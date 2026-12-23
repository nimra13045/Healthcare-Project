"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import AddCircleOutlineRoundedIcon from "@mui/icons-material/AddCircleOutlineRounded";
import AddPhotoAlternateRoundedIcon from "@mui/icons-material/AddPhotoAlternateRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import ForumRoundedIcon from "@mui/icons-material/ForumRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import PushPinRoundedIcon from "@mui/icons-material/PushPinRounded";
import VerifiedRoundedIcon from "@mui/icons-material/VerifiedRounded";
import { API_URL, apiFetch } from "@/lib/auth-api";

interface MyStory {
  id: string;
  title: string;
  content: string;
  imageUrl?: string;
  storyType?: "text" | "audio" | "video";
  mediaUrl?: string;
  theme?: string;
  ctaLabel?: string;
  ctaRoute?: string;
  createdAt: string;
}

const STORY_CTA_OPTIONS = [
  { label: "None (Info Only)", route: "" },
  { label: "Apply for Internship (/internships)", route: "/internships" },
  { label: "Book a Consultation (/finddoctor)", route: "/finddoctor" },
  { label: "Watch Health Education (/health-education)", route: "/health-education" },
];

interface MyPost {
  id: string;
  category: string;
  title: string;
  content: string;
  imageUrl?: string;
  youtubeVideoId?: string;
  isPinned?: boolean;
  likeCount: number;
  commentCount: number;
  createdAt: string;
}

export default function CommunityStoriesManager({
  role,
  isVerified = true,
}: {
  role: "doctor" | "organization" | "admin";
  isVerified?: boolean;
}) {
  const [stories, setStories] = useState<MyStory[]>([]);
  const [posts, setPosts] = useState<MyPost[]>([]);
  const [allStories, setAllStories] = useState<Array<MyStory & { authorName?: string; authorRole?: string }>>([]);
  const [allPosts, setAllPosts] = useState<Array<MyPost & { authorName?: string; authorRole?: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [storyForm, setStoryForm] = useState({
    storyType: "text" as "text" | "audio" | "video",
    theme: "teal",
    title: "",
    content: "",
    imageUrl: "",
    mediaUrl: "",
    ctaRoute: "",
  });
  const [storyBusy, setStoryBusy] = useState(false);
  const [polishBusy, setPolishBusy] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);

  const handleStoryPhotoUpload = async (file?: File | null) => {
    if (!file) return;
    setError("");
    setNotice("");
    setPhotoUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await apiFetch("/community/stories/upload-photo", {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(Array.isArray(data?.message) ? data.message.join(", ") : data?.message || "Failed to upload story photo.");
        return;
      }
      if (data?.imageUrl) {
        setStoryForm((prev) => ({ ...prev, imageUrl: data.imageUrl }));
        setNotice("Story photo uploaded cleanly.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload story photo.");
    } finally {
      setPhotoUploading(false);
    }
  };

  const [postForm, setPostForm] = useState({
    title: "",
    category: "Clinical Cases",
    content: "",
    imageUrl: "",
    youtubeUrl: "",
  });
  const [postBusy, setPostBusy] = useState(false);
  const [postPhotoUploading, setPostPhotoUploading] = useState(false);

  const handlePostPhotoUpload = async (file?: File | null) => {
    if (!file) return;
    setError("");
    setNotice("");
    setPostPhotoUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await apiFetch("/community/posts/upload-photo", {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(Array.isArray(data?.message) ? data.message.join(", ") : data?.message || "Failed to upload post photo.");
        return;
      }
      if (data?.imageUrl) {
        setPostForm((prev) => ({ ...prev, imageUrl: data.imageUrl }));
        setNotice("Post photo attached cleanly.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload post photo.");
    } finally {
      setPostPhotoUploading(false);
    }
  };

  const loadMine = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/community/me");
      if (res.ok) {
        const data = await res.json();
        setStories(Array.isArray(data?.stories) ? data.stories : []);
        setPosts(Array.isArray(data?.posts) ? data.posts : []);
      }
      if (role === "admin") {
        const [sRes, pRes] = await Promise.all([
          fetch(`${API_URL}/community/stories`),
          fetch(`${API_URL}/community/posts`),
        ]);
        if (sRes.ok) {
          const sData = await sRes.json();
          setAllStories(Array.isArray(sData) ? sData : []);
        }
        if (pRes.ok) {
          const pData = await pRes.json();
          setAllPosts(Array.isArray(pData) ? pData : []);
        }
      }
    } catch {
      // Ignore initial load error
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    void loadMine();
  }, [loadMine]);

  const handlePolishStory = async () => {
    setError("");
    setNotice("");
    if (storyForm.content.trim().length < 5 && storyForm.title.trim().length < 3) {
      setError("Enter a story headline or message first to polish with AI.");
      return;
    }
    setPolishBusy(true);
    try {
      const res = await apiFetch(
        "/community/stories/ai-polish",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: storyForm.title, content: storyForm.content }),
        },
        30000,
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.message || "Failed to polish story.");
        return;
      }
      setStoryForm((prev) => ({
        ...prev,
        title: data?.title || prev.title,
        content: data?.content || prev.content,
      }));
      setNotice("AI polished your 24-hour story caption.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not polish story.");
    } finally {
      setPolishBusy(false);
    }
  };

  const handlePublishStory = async () => {
    setError("");
    setNotice("");
    if (!isVerified) {
      setError(`Only verified ${role === "doctor" ? "doctors" : "organizations"} can publish 24-Hour Verified Health Stories.`);
      return;
    }
    setStoryBusy(true);
    try {
      const res = await apiFetch("/community/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(storyForm),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(Array.isArray(data?.message) ? data.message.join(", ") : data?.message || "Failed to publish story.");
        return;
      }
      setStories((prev) => [data, ...prev]);
      setStoryForm({ storyType: "text", theme: "teal", title: "", content: "", imageUrl: "", mediaUrl: "", ctaRoute: "" });
      setNotice("24-Hour Verified Health Story published live to /community.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish story.");
    } finally {
      setStoryBusy(false);
    }
  };

  const handlePublishPost = async () => {
    setError("");
    setNotice("");
    setPostBusy(true);
    try {
      const res = await apiFetch("/community/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(postForm),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(Array.isArray(data?.message) ? data.message.join(", ") : data?.message || "Failed to publish post.");
        return;
      }
      setPosts((prev) => [data, ...prev]);
      setPostForm({ title: "", category: "Clinical Cases", content: "", imageUrl: "", youtubeUrl: "" });
      setNotice("Community discussion post published live to /community.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish post.");
    } finally {
      setPostBusy(false);
    }
  };

  const handleDeleteStory = async (id: string) => {
    const res = await apiFetch(`/community/stories/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setStories((prev) => prev.filter((s) => s.id !== id));
      setAllStories((prev) => prev.filter((s) => s.id !== id));
    }
  };

  const handleDeletePost = async (id: string) => {
    const res = await apiFetch(`/community/posts/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setPosts((prev) => prev.filter((p) => p.id !== id));
      setAllPosts((prev) => prev.filter((p) => p.id !== id));
    }
  };

  const [editingPost, setEditingPost] = useState<{
    id: string;
    title: string;
    category: string;
    content: string;
    imageUrl: string;
    youtubeUrl: string;
  } | null>(null);
  const [editBusy, setEditBusy] = useState(false);
  const [editPhotoUploading, setEditPhotoUploading] = useState(false);

  const openEditPost = (p: MyPost) => {
    setEditingPost({
      id: p.id,
      title: p.title || "",
      category: p.category || "Clinical Cases",
      content: p.content || "",
      imageUrl: p.imageUrl || "",
      youtubeUrl: p.youtubeVideoId ? `https://www.youtube.com/watch?v=${p.youtubeVideoId}` : "",
    });
  };

  const handleEditPostPhotoUpload = async (file?: File | null) => {
    if (!file || !editingPost) return;
    setError("");
    setEditPhotoUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await apiFetch("/community/posts/upload-photo", {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(Array.isArray(data?.message) ? data.message.join(", ") : data?.message || "Failed to upload photo.");
        return;
      }
      if (data?.imageUrl) {
        setEditingPost((prev) => (prev ? { ...prev, imageUrl: data.imageUrl } : prev));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload photo.");
    } finally {
      setEditPhotoUploading(false);
    }
  };

  const handleSavePostEdit = async () => {
    if (!editingPost) return;
    setError("");
    setNotice("");
    setEditBusy(true);
    try {
      const res = await apiFetch(`/community/posts/${encodeURIComponent(editingPost.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editingPost.title,
          category: editingPost.category,
          content: editingPost.content,
          imageUrl: editingPost.imageUrl,
          youtubeUrl: editingPost.youtubeUrl,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(Array.isArray(data?.message) ? data.message.join(", ") : data?.message || "Failed to update post.");
        return;
      }
      const applyUpdate = <T extends MyPost>(arr: T[]) =>
        arr.map((item) => (item.id === editingPost.id ? { ...item, ...data } : item));
      setPosts(applyUpdate);
      setAllPosts(applyUpdate);
      setEditingPost(null);
      setNotice("Community post updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update post.");
    } finally {
      setEditBusy(false);
    }
  };

  const handleTogglePin = async (p: MyPost) => {
    setError("");
    setNotice("");
    try {
      const res = await apiFetch(`/community/posts/${encodeURIComponent(p.id)}/pin`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPinned: !p.isPinned }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.message || "Failed to update pin status.");
        return;
      }
      const applyPin = <T extends MyPost>(arr: T[]) =>
        arr.map((item) => (item.id === p.id ? { ...item, isPinned: Boolean(data?.isPinned) } : item));
      setPosts(applyPin);
      setAllPosts(applyPin);
      setNotice(data?.isPinned ? "Post pinned as Official Pinned." : "Post unpinned.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not toggle pin.");
    }
  };

  return (
    <Stack spacing={3} sx={{ width: "100%", minWidth: 0, overflowX: "hidden" }}>
      <Paper elevation={0} sx={{ p: { xs: 2, sm: 3.5 }, borderRadius: 3, border: "1px solid #E8EDF2", width: "100%", minWidth: 0, overflow: "hidden" }}>
        <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { xs: "flex-start", sm: "center" }, gap: 1.5, flexWrap: "wrap", minWidth: 0 }}>
          <Stack direction="row" spacing={1.2} sx={{ alignItems: "center", minWidth: 0 }}>
            <ForumRoundedIcon sx={{ color: "#079B91", flexShrink: 0 }} />
            <Typography sx={{ fontWeight: 800, fontSize: { xs: 16, sm: 18 }, color: "#1A2B3C", wordBreak: "break-word" }}>
              Community &amp; 24-Hour Verified Stories
            </Typography>
          </Stack>
          <Button
            component={Link}
            href="/community"
            size="small"
            variant="outlined"
            endIcon={<OpenInNewRoundedIcon />}
            sx={{ textTransform: "none", borderColor: "#079B91", color: "#079B91", fontWeight: 700, alignSelf: { xs: "flex-start", sm: "auto" }, whiteSpace: "nowrap" }}
          >
            View Public /community
          </Button>
        </Stack>
      </Paper>

      {error && <Alert severity="error" onClose={() => setError("")}>{error}</Alert>}
      {notice && <Alert severity="success" onClose={() => setNotice("")}>{notice}</Alert>}

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "repeat(2, minmax(0, 1fr))" }, gap: 3, width: "100%", minWidth: 0 }}>
        {/* 1. Post a 24-Hour Verified Health Story (Text, Audio, or Video) */}
        <Paper elevation={0} sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3, border: "1px solid #E8EDF2", minWidth: 0, overflow: "hidden" }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 1, mb: 1.5, minWidth: 0 }}>
            <Typography sx={{ fontWeight: 800, fontSize: 16, color: "#1A2B3C" }}>
              1. Post a 24-Hour Verified Health Story
            </Typography>
            <Chip
              icon={<VerifiedRoundedIcon />}
              label={isVerified ? "Verified Story Ring" : "Pending Verification"}
              size="small"
              color={isVerified ? "success" : "warning"}
              variant="outlined"
            />
          </Stack>
          <Stack spacing={1.75}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
              <TextField
                select
                size="small"
                fullWidth
                label="Story Format"
                value={storyForm.storyType}
                onChange={(e) => setStoryForm({ ...storyForm, storyType: e.target.value as "text" | "audio" | "video" })}
              >
                <MenuItem value="text">Text / Tip Story</MenuItem>
                <MenuItem value="audio">Audio Health Note</MenuItem>
                <MenuItem value="video">Video Story (YouTube)</MenuItem>
              </TextField>
              {storyForm.storyType === "text" && (
                <TextField
                  select
                  size="small"
                  fullWidth
                  label="Card Gradient Theme"
                  value={storyForm.theme}
                  onChange={(e) => setStoryForm({ ...storyForm, theme: e.target.value })}
                >
                  <MenuItem value="teal">Teal Care</MenuItem>
                  <MenuItem value="indigo">Deep Indigo</MenuItem>
                  <MenuItem value="emerald">Emerald Wellness</MenuItem>
                  <MenuItem value="amber">Warm Amber</MenuItem>
                  <MenuItem value="rose">Cardio Rose</MenuItem>
                </TextField>
              )}
            </Stack>

            <TextField
              size="small"
              fullWidth
              label="Story Headline"
              placeholder="e.g., Dengue Prevention Tips for This Monsoon"
              value={storyForm.title}
              onChange={(e) => setStoryForm({ ...storyForm, title: e.target.value })}
            />

            {storyForm.storyType === "video" && (
              <TextField
                size="small"
                fullWidth
                label="YouTube Video URL"
                placeholder="https://www.youtube.com/watch?v=..."
                value={storyForm.mediaUrl}
                onChange={(e) => setStoryForm({ ...storyForm, mediaUrl: e.target.value })}
              />
            )}

            {storyForm.storyType === "audio" && (
              <TextField
                size="small"
                fullWidth
                label="Audio File URL (optional https://...mp3)"
                placeholder="https://example.com/health-note.mp3"
                value={storyForm.mediaUrl}
                onChange={(e) => setStoryForm({ ...storyForm, mediaUrl: e.target.value })}
              />
            )}

            <TextField
              size="small"
              fullWidth
              multiline
              minRows={3}
              label={storyForm.storyType === "audio" ? "Audio Note Summary / Transcript" : "Health Tip / Story Caption"}
              placeholder="Share a concise 24-hour awareness update..."
              value={storyForm.content}
              onChange={(e) => setStoryForm({ ...storyForm, content: e.target.value })}
            />

            {storyForm.storyType === "text" && (
              <Stack spacing={1.5}>
                <Button
                  component="label"
                  variant="outlined"
                  fullWidth
                  disabled={photoUploading || storyBusy || !isVerified}
                  startIcon={photoUploading ? <CircularProgress size={16} /> : <AddPhotoAlternateRoundedIcon />}
                  sx={{
                    py: 1.5,
                    px: 2,
                    borderStyle: "dashed",
                    borderWidth: 1.5,
                    borderRadius: 2,
                    borderColor: "#079B91",
                    color: "#079B91",
                    bgcolor: "rgba(7, 155, 145, 0.03)",
                    textTransform: "none",
                    fontWeight: 700,
                    whiteSpace: "nowrap",
                    "&:hover": { borderStyle: "dashed", borderWidth: 1.5, bgcolor: "rgba(7, 155, 145, 0.08)" },
                  }}
                >
                  {photoUploading ? "Uploading Photo..." : "Upload Photo / Poster (JPG, PNG, WebP)"}
                  <input
                    type="file"
                    hidden
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      void handleStoryPhotoUpload(f);
                    }}
                  />
                </Button>
                {storyForm.imageUrl && (
                  <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 2, bgcolor: "#F8FAFC" }}>
                    <Box
                      component="img"
                      src={storyForm.imageUrl.startsWith("/uploads/") ? `${API_URL}${storyForm.imageUrl}` : storyForm.imageUrl}
                      alt="Story poster preview"
                      sx={{ width: "100%", maxHeight: 180, objectFit: "contain", borderRadius: 1.5, bgcolor: "rgba(15,23,42,0.04)", mb: 1 }}
                    />
                    <Button
                      size="small"
                      color="error"
                      variant="text"
                      startIcon={<DeleteOutlineRoundedIcon />}
                      onClick={() => setStoryForm((prev) => ({ ...prev, imageUrl: "" }))}
                      sx={{ textTransform: "none", fontWeight: 700 }}
                    >
                      Remove Photo
                    </Button>
                  </Paper>
                )}
                <TextField
                  size="small"
                  fullWidth
                  label="Or paste Image URL (https://...)"
                  placeholder="https://example.com/health-banner.jpg"
                  value={storyForm.imageUrl}
                  onChange={(e) => setStoryForm({ ...storyForm, imageUrl: e.target.value })}
                />
              </Stack>
            )}

            <TextField
              select
              size="small"
              fullWidth
              label="Action Link / Offer CTA (optional)"
              value={storyForm.ctaRoute}
              onChange={(e) => setStoryForm({ ...storyForm, ctaRoute: e.target.value })}
            >
              {STORY_CTA_OPTIONS.map((opt) => (
                <MenuItem key={opt.label} value={opt.route}>{opt.label}</MenuItem>
              ))}
            </TextField>

            <Stack direction="row" spacing={1.5} sx={{ flexWrap: "wrap", gap: 1 }}>
              <Button
                variant="outlined"
                disabled={polishBusy || storyBusy}
                onClick={() => void handlePolishStory()}
                startIcon={polishBusy ? <CircularProgress size={16} /> : <AutoAwesomeRoundedIcon />}
                sx={{ borderColor: "#079B91", color: "#079B91", textTransform: "none", fontWeight: 700 }}
              >
                {polishBusy ? "Polishing..." : "AI Polish Caption"}
              </Button>
              <Button
                variant="contained"
                disabled={storyBusy || !isVerified}
                onClick={() => void handlePublishStory()}
                startIcon={storyBusy ? <CircularProgress size={16} color="inherit" /> : <AddCircleOutlineRoundedIcon />}
                sx={{ bgcolor: "#079B91", "&:hover": { bgcolor: "#067E76" }, textTransform: "none", fontWeight: 700 }}
              >
                {storyBusy ? "Publishing..." : "Publish Story"}
              </Button>
            </Stack>
          </Stack>
        </Paper>

        {/* 2. Publish a Community Post */}
        <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid #E8EDF2" }}>
          <Typography sx={{ fontWeight: 800, fontSize: 16, color: "#1A2B3C", mb: 1.5 }}>
            2. Publish a Community Discussion Post
          </Typography>
          <Stack spacing={1.75}>
            <TextField
              size="small"
              fullWidth
              label="Post Title"
              placeholder="e.g., Managing Early Hypertension in Young Adults"
              value={postForm.title}
              onChange={(e) => setPostForm({ ...postForm, title: e.target.value })}
            />
            <TextField
              select
              size="small"
              fullWidth
              label="Topic Category"
              value={postForm.category}
              onChange={(e) => setPostForm({ ...postForm, category: e.target.value })}
            >
              {["Clinical Cases", "Student Hub", "AI Insights", "General Wellness"].map((cat) => (
                <MenuItem key={cat} value={cat}>{cat}</MenuItem>
              ))}
            </TextField>
            <TextField
              size="small"
              fullWidth
              multiline
              minRows={3}
              label="Discussion Content"
              placeholder="Write a clinical insight, guidance note, or community announcement..."
              value={postForm.content}
              onChange={(e) => setPostForm({ ...postForm, content: e.target.value })}
            />
            <Stack spacing={1.25}>
              <Button
                component="label"
                variant="outlined"
                fullWidth
                disabled={postPhotoUploading || postBusy}
                startIcon={postPhotoUploading ? <CircularProgress size={16} /> : <AddPhotoAlternateRoundedIcon />}
                sx={{
                  py: 1.25,
                  px: 2,
                  borderStyle: "dashed",
                  borderWidth: 1.5,
                  borderRadius: 2,
                  borderColor: "#079B91",
                  color: "#079B91",
                  bgcolor: "rgba(7, 155, 145, 0.03)",
                  textTransform: "none",
                  fontWeight: 700,
                  whiteSpace: "nowrap",
                  "&:hover": { borderStyle: "dashed", borderWidth: 1.5, bgcolor: "rgba(7, 155, 145, 0.08)" },
                }}
              >
                {postPhotoUploading ? "Uploading Photo..." : "Attach Photo / Poster (JPG, PNG, WebP)"}
                <input
                  type="file"
                  hidden
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    void handlePostPhotoUpload(f);
                  }}
                />
              </Button>
              {postForm.imageUrl && (
                <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 2, bgcolor: "#F8FAFC" }}>
                  <Box
                    component="img"
                    src={postForm.imageUrl.startsWith("/uploads/") ? `${API_URL}${postForm.imageUrl}` : postForm.imageUrl}
                    alt="Post attachment preview"
                    sx={{ width: "100%", maxHeight: 160, objectFit: "contain", borderRadius: 1.5, bgcolor: "rgba(15,23,42,0.04)", mb: 1 }}
                  />
                  <Button
                    size="small"
                    color="error"
                    variant="text"
                    startIcon={<DeleteOutlineRoundedIcon />}
                    onClick={() => setPostForm((prev) => ({ ...prev, imageUrl: "" }))}
                    sx={{ textTransform: "none", fontWeight: 700 }}
                  >
                    Remove Photo
                  </Button>
                </Paper>
              )}
              <TextField
                size="small"
                fullWidth
                label="Or paste Image URL (https://...)"
                placeholder="https://example.com/poster.jpg"
                value={postForm.imageUrl}
                onChange={(e) => setPostForm({ ...postForm, imageUrl: e.target.value })}
              />
              <TextField
                size="small"
                fullWidth
                label="Optional YouTube Video URL"
                placeholder="https://www.youtube.com/watch?v=..."
                value={postForm.youtubeUrl}
                onChange={(e) => setPostForm({ ...postForm, youtubeUrl: e.target.value })}
              />
            </Stack>
            <Button
              variant="contained"
              disabled={postBusy}
              onClick={() => void handlePublishPost()}
              startIcon={postBusy ? <CircularProgress size={16} color="inherit" /> : <AddCircleOutlineRoundedIcon />}
              sx={{ alignSelf: "flex-start", bgcolor: "#079B91", "&:hover": { bgcolor: "#067E76" }, textTransform: "none", fontWeight: 700 }}
            >
              {postBusy ? "Publishing..." : "Publish Community Post"}
            </Button>
          </Stack>
        </Paper>
      </Box>

      {/* Partition A: Active 24-Hour Verified Stories */}
      <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid #E8EDF2" }}>
        <Typography sx={{ fontWeight: 800, fontSize: 17, color: "#1A2B3C", mb: 2 }}>
          Partition A: Active 24-Hour Verified Stories ({stories.length})
        </Typography>
        {loading ? (
          <CircularProgress size={22} />
        ) : stories.length === 0 ? (
          <Alert severity="info">You haven&apos;t published any active 24-hour stories yet.</Alert>
        ) : (
          <Stack spacing={2}>
            {stories.map((s) => (
              <Paper key={s.id} variant="outlined" sx={{ p: 2, borderRadius: 2.5, bgcolor: "#F0FDFA" }}>
                <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", gap: 1.5 }}>
                  <Box>
                    <Stack direction="row" spacing={1} sx={{ mb: 0.5, flexWrap: "wrap" }}>
                      <Chip label={`24h ${(s.storyType || "text").toUpperCase()} Story`} size="small" color="success" sx={{ fontWeight: 700 }} />
                      {s.ctaRoute && <Chip label={`CTA: ${s.ctaLabel || s.ctaRoute}`} size="small" variant="outlined" />}
                    </Stack>
                    <Typography sx={{ fontWeight: 700 }}>{s.title}</Typography>
                    <Typography sx={{ fontSize: 13, color: "#475569" }}>{s.content}</Typography>
                  </Box>
                  <Button
                    size="small"
                    color="error"
                    variant="outlined"
                    startIcon={<DeleteOutlineRoundedIcon />}
                    onClick={() => void handleDeleteStory(s.id)}
                    sx={{ textTransform: "none", flexShrink: 0 }}
                  >
                    Delete
                  </Button>
                </Stack>
              </Paper>
            ))}
          </Stack>
        )}
      </Paper>

      {/* Partition B: Published Community Posts */}
      <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid #E8EDF2" }}>
        <Typography sx={{ fontWeight: 800, fontSize: 17, color: "#1A2B3C", mb: 2 }}>
          Partition B: Published Community Posts ({posts.length})
        </Typography>
        {loading ? (
          <CircularProgress size={22} />
        ) : posts.length === 0 ? (
          <Alert severity="info">You haven&apos;t published any community posts yet.</Alert>
        ) : (
          <Stack spacing={2}>
            {posts.map((p) => (
              <Paper key={p.id} variant="outlined" sx={{ p: 2, borderRadius: 2.5 }}>
                <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, gap: 1.5 }}>
                  <Box>
                    <Stack direction="row" spacing={1} sx={{ mb: 0.5, flexWrap: "wrap" }}>
                      <Chip label={p.category} size="small" sx={{ fontWeight: 700 }} />
                      {p.isPinned && <Chip icon={<PushPinRoundedIcon sx={{ fontSize: 14 }} />} label="Official Pinned" size="small" color="success" sx={{ fontWeight: 700 }} />}
                      {p.imageUrl && <Chip label="Photo Attached" size="small" variant="outlined" />}
                      {p.youtubeVideoId && <Chip label="YouTube Video" size="small" variant="outlined" />}
                    </Stack>
                    <Typography sx={{ fontWeight: 700 }}>{p.title}</Typography>
                    <Typography sx={{ fontSize: 13, color: "#475569" }}>{p.content}</Typography>
                    <Typography sx={{ fontSize: 11.5, color: "#64748B", mt: 0.5 }}>
                      {p.likeCount} likes · {p.commentCount} comments
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={1} sx={{ flexShrink: 0, flexWrap: "wrap" }}>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<EditOutlinedIcon />}
                      onClick={() => openEditPost(p)}
                      sx={{ textTransform: "none", borderColor: "#079B91", color: "#079B91" }}
                    >
                      Edit
                    </Button>
                    {role === "admin" && (
                      <Button
                        size="small"
                        variant={p.isPinned ? "contained" : "outlined"}
                        startIcon={<PushPinRoundedIcon />}
                        onClick={() => void handleTogglePin(p)}
                        sx={{
                          textTransform: "none",
                          bgcolor: p.isPinned ? "#079B91" : undefined,
                          borderColor: "#079B91",
                          color: p.isPinned ? "#fff" : "#079B91",
                        }}
                      >
                        {p.isPinned ? "Unpin" : "Pin Official"}
                      </Button>
                    )}
                    <Button
                      size="small"
                      color="error"
                      variant="outlined"
                      startIcon={<DeleteOutlineRoundedIcon />}
                      onClick={() => void handleDeletePost(p.id)}
                      sx={{ textTransform: "none" }}
                    >
                      Delete
                    </Button>
                  </Stack>
                </Stack>
              </Paper>
            ))}
          </Stack>
        )}
      </Paper>

      {role === "admin" && (
        <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid #E8EDF2" }}>
          <Typography sx={{ fontWeight: 800, fontSize: 17, color: "#1A2B3C", mb: 0.5 }}>
            4. Moderate All Platform Stories ({allStories.length}) &amp; Posts ({allPosts.length})
          </Typography>
          <Typography sx={{ fontSize: 13, color: "#64748B", mb: 2 }}>
            Review all active 24-hour stories and community discussions from Doctors and Organizations, edit or pin official posts, and remove inappropriate items in one click.
          </Typography>
          {allStories.length === 0 && allPosts.length === 0 ? (
            <Alert severity="info">No active platform stories or community posts found.</Alert>
          ) : (
            <Stack spacing={1.75}>
              {allStories.map((s) => (
                <Paper key={`mod-story-${s.id}`} variant="outlined" sx={{ p: 2, borderRadius: 2.5, bgcolor: "#F8FAFC" }}>
                  <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", gap: 1.5 }}>
                    <Box>
                      <Stack direction="row" spacing={1} sx={{ mb: 0.5, flexWrap: "wrap" }}>
                        <Chip label={`24h ${(s.storyType || "text").toUpperCase()} Story`} size="small" color="primary" variant="outlined" sx={{ fontWeight: 700 }} />
                        <Chip label={`${s.authorName || "Member"} (${s.authorRole || "user"})`} size="small" sx={{ fontWeight: 600 }} />
                        {s.ctaRoute && <Chip label={`CTA: ${s.ctaLabel || s.ctaRoute}`} size="small" color="success" variant="outlined" />}
                      </Stack>
                      <Typography sx={{ fontWeight: 700 }}>{s.title}</Typography>
                      <Typography sx={{ fontSize: 13, color: "#475569" }}>{s.content}</Typography>
                    </Box>
                    <Button
                      size="small"
                      color="error"
                      variant="outlined"
                      startIcon={<DeleteOutlineRoundedIcon />}
                      onClick={() => void handleDeleteStory(s.id)}
                      sx={{ textTransform: "none", flexShrink: 0 }}
                    >
                      Delete
                    </Button>
                  </Stack>
                </Paper>
              ))}
              {allStories.length > 0 && allPosts.length > 0 && <Divider />}
              {allPosts.map((p) => (
                <Paper key={`mod-post-${p.id}`} variant="outlined" sx={{ p: 2, borderRadius: 2.5 }}>
                  <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, gap: 1.5 }}>
                    <Box>
                      <Stack direction="row" spacing={1} sx={{ mb: 0.5, flexWrap: "wrap" }}>
                        <Chip label={p.category} size="small" sx={{ fontWeight: 700 }} />
                        <Chip label={`${p.authorName || "Member"} (${p.authorRole || "user"})`} size="small" variant="outlined" />
                        {p.isPinned && <Chip icon={<PushPinRoundedIcon sx={{ fontSize: 14 }} />} label="Official Pinned" size="small" color="success" sx={{ fontWeight: 700 }} />}
                      </Stack>
                      <Typography sx={{ fontWeight: 700 }}>{p.title}</Typography>
                      <Typography sx={{ fontSize: 13, color: "#475569" }}>{p.content}</Typography>
                    </Box>
                    <Stack direction="row" spacing={1} sx={{ flexShrink: 0, flexWrap: "wrap" }}>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<EditOutlinedIcon />}
                        onClick={() => openEditPost(p)}
                        sx={{ textTransform: "none", borderColor: "#079B91", color: "#079B91" }}
                      >
                        Edit
                      </Button>
                      <Button
                        size="small"
                        variant={p.isPinned ? "contained" : "outlined"}
                        startIcon={<PushPinRoundedIcon />}
                        onClick={() => void handleTogglePin(p)}
                        sx={{
                          textTransform: "none",
                          bgcolor: p.isPinned ? "#079B91" : undefined,
                          borderColor: "#079B91",
                          color: p.isPinned ? "#fff" : "#079B91",
                        }}
                      >
                        {p.isPinned ? "Unpin" : "Pin Official"}
                      </Button>
                      <Button
                        size="small"
                        color="error"
                        variant="outlined"
                        startIcon={<DeleteOutlineRoundedIcon />}
                        onClick={() => void handleDeletePost(p.id)}
                        sx={{ textTransform: "none" }}
                      >
                        Delete
                      </Button>
                    </Stack>
                  </Stack>
                </Paper>
              ))}
            </Stack>
          )}
        </Paper>
      )}

      {/* Edit Post Modal */}
      <Dialog open={Boolean(editingPost)} onClose={() => setEditingPost(null)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 800 }}>Edit Community Post</DialogTitle>
        {editingPost && (
          <DialogContent dividers>
            <Stack spacing={1.75} sx={{ pt: 0.5 }}>
              <TextField
                size="small"
                fullWidth
                label="Post Title"
                value={editingPost.title}
                onChange={(e) => setEditingPost({ ...editingPost, title: e.target.value })}
              />
              <TextField
                select
                size="small"
                fullWidth
                label="Topic Category"
                value={editingPost.category}
                onChange={(e) => setEditingPost({ ...editingPost, category: e.target.value })}
              >
                {["Clinical Cases", "Student Hub", "AI Insights", "General Wellness"].map((cat) => (
                  <MenuItem key={cat} value={cat}>{cat}</MenuItem>
                ))}
              </TextField>
              <TextField
                size="small"
                fullWidth
                multiline
                minRows={3}
                label="Discussion Content"
                value={editingPost.content}
                onChange={(e) => setEditingPost({ ...editingPost, content: e.target.value })}
              />
              <Button
                component="label"
                variant="outlined"
                fullWidth
                disabled={editPhotoUploading || editBusy}
                startIcon={editPhotoUploading ? <CircularProgress size={16} /> : <AddPhotoAlternateRoundedIcon />}
                sx={{
                  py: 1.2,
                  borderStyle: "dashed",
                  borderWidth: 1.5,
                  borderRadius: 2,
                  borderColor: "#079B91",
                  color: "#079B91",
                  textTransform: "none",
                  fontWeight: 700,
                }}
              >
                {editPhotoUploading ? "Uploading..." : "Replace / Attach Photo (JPG, PNG, WebP)"}
                <input
                  type="file"
                  hidden
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    void handleEditPostPhotoUpload(f);
                  }}
                />
              </Button>
              {editingPost.imageUrl && (
                <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 2, bgcolor: "#F8FAFC" }}>
                  <Box
                    component="img"
                    src={editingPost.imageUrl.startsWith("/uploads/") ? `${API_URL}${editingPost.imageUrl}` : editingPost.imageUrl}
                    alt="Edit post preview"
                    sx={{ width: "100%", maxHeight: 160, objectFit: "contain", borderRadius: 1.5, mb: 0.75 }}
                  />
                  <Button
                    size="small"
                    color="error"
                    onClick={() => setEditingPost({ ...editingPost, imageUrl: "" })}
                    sx={{ textTransform: "none", fontWeight: 700 }}
                  >
                    Remove Photo
                  </Button>
                </Paper>
              )}
              <TextField
                size="small"
                fullWidth
                label="Image URL (optional)"
                value={editingPost.imageUrl}
                onChange={(e) => setEditingPost({ ...editingPost, imageUrl: e.target.value })}
              />
              <TextField
                size="small"
                fullWidth
                label="YouTube Video URL (optional)"
                value={editingPost.youtubeUrl}
                onChange={(e) => setEditingPost({ ...editingPost, youtubeUrl: e.target.value })}
              />
            </Stack>
          </DialogContent>
        )}
        <DialogActions>
          <Button onClick={() => setEditingPost(null)} sx={{ textTransform: "none" }}>Cancel</Button>
          <Button variant="contained" disabled={editBusy} onClick={() => void handleSavePostEdit()} sx={{ bgcolor: "#079B91", textTransform: "none", fontWeight: 700 }}>
            {editBusy ? "Saving..." : "Save Changes"}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
