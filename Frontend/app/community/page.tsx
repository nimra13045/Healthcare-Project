"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { motion, useReducedMotion } from "framer-motion";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Collapse,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  InputAdornment,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import ForumRoundedIcon from "@mui/icons-material/ForumRounded";
import LocalHospitalRoundedIcon from "@mui/icons-material/LocalHospitalRounded";
import SchoolRoundedIcon from "@mui/icons-material/SchoolRounded";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import FavoriteBorderRoundedIcon from "@mui/icons-material/FavoriteBorderRounded";
import FavoriteRoundedIcon from "@mui/icons-material/FavoriteRounded";
import ChatBubbleOutlineRoundedIcon from "@mui/icons-material/ChatBubbleOutlineRounded";
import VerifiedRoundedIcon from "@mui/icons-material/VerifiedRounded";
import AddCircleOutlineRoundedIcon from "@mui/icons-material/AddCircleOutlineRounded";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import ChevronLeftRoundedIcon from "@mui/icons-material/ChevronLeftRounded";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import GraphicEqRoundedIcon from "@mui/icons-material/GraphicEqRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import AddPhotoAlternateRoundedIcon from "@mui/icons-material/AddPhotoAlternateRounded";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import PushPinRoundedIcon from "@mui/icons-material/PushPinRounded";
import Footer from "@/components/layout/Footer";
import { API_URL, apiFetch } from "@/lib/auth-api";
import { useAuth } from "@/components/auth/AuthProvider";

const Navbar = dynamic(() => import("@/components/layout/Navbar"), { ssr: false });

interface Story {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  specialization?: string | null;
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

interface StoryGroup {
  authorId: string;
  authorName: string;
  authorRole: string;
  specialization?: string | null;
  stories: Story[];
}

interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  authorVerified: boolean;
  content: string;
  createdAt: string;
}

interface Post {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  authorVerified: boolean;
  specialization?: string | null;
  category: string;
  title: string;
  content: string;
  imageUrl?: string;
  youtubeVideoId?: string;
  isPinned?: boolean;
  createdAt: string;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  comments: PostComment[];
}

const TOPICS = [
  { label: "All Discussions", icon: <ForumRoundedIcon /> },
  { label: "Clinical Cases", icon: <LocalHospitalRoundedIcon /> },
  { label: "Student Hub", icon: <SchoolRoundedIcon /> },
  { label: "AI Insights", icon: <AutoAwesomeRoundedIcon /> },
  { label: "General Wellness", icon: <VerifiedRoundedIcon /> },
];

const STORY_GRADIENTS: Record<string, string> = {
  teal: "linear-gradient(135deg, #0F766E 0%, #07998F 55%, #0EA5E9 100%)",
  indigo: "linear-gradient(135deg, #1E1B4B 0%, #3730A3 60%, #6366F1 100%)",
  emerald: "linear-gradient(135deg, #064E3B 0%, #059669 60%, #34D399 100%)",
  amber: "linear-gradient(135deg, #78350F 0%, #D97706 60%, #F59E0B 100%)",
  rose: "linear-gradient(135deg, #881337 0%, #E11D48 60%, #FB7185 100%)",
};

function formatRelative(iso: string): string {
  const diffSec = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(iso).toLocaleDateString();
}

function consultationCta(story: Story): { href: string; label: string } | null {
  // Video consultation CTAs are derived from the server-provided role only.
  // Names and verified badges are presentation data and must never confer doctor attribution.
  if (story.storyType !== "video" && story.ctaRoute !== "/finddoctor") return null;
  const role = story.authorRole?.trim().toLowerCase();
  const name = story.authorName?.trim();
  return role === "doctor" && name
    ? { href: "/finddoctor", label: `Consult Dr. ${name.replace(/^dr\.\s*/i, "")}` }
    : { href: "/finddoctor", label: "Consult with Specialist" };
}

export default function CommunityPage() {
  const { session } = useAuth();
  const reducedMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState(0);
  const [stories, setStories] = useState<Story[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Post composer
  const [newPostTitle, setNewPostTitle] = useState("");
  const [newPostCategory, setNewPostCategory] = useState("General Wellness");
  const [newPostText, setNewPostText] = useState("");
  const [newPostImageUrl, setNewPostImageUrl] = useState("");
  const [newPostYoutubeUrl, setNewPostYoutubeUrl] = useState("");
  const [postPhotoUploading, setPostPhotoUploading] = useState(false);
  const [posting, setPosting] = useState(false);

  const handlePostPhotoUpload = async (file?: File | null) => {
    if (!file) return;
    setError("");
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
        setNewPostImageUrl(data.imageUrl);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload post photo.");
    } finally {
      setPostPhotoUploading(false);
    }
  };

  // Comments
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  // Interactive Story Viewer Modal (grouped by author)
  const [viewerGroup, setViewerGroup] = useState<StoryGroup | null>(null);
  const [viewerIdx, setViewerIdx] = useState(0);

  // Story composer
  const [storyDialogOpen, setStoryDialogOpen] = useState(false);
  const [storyForm, setStoryForm] = useState({
    storyType: "text" as "text" | "audio" | "video",
    theme: "teal",
    title: "",
    content: "",
    imageUrl: "",
    mediaUrl: "",
    ctaRoute: "",
  });
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const [storyBusy, setStoryBusy] = useState(false);

  const canPostStory = session?.role === "doctor" || session?.role === "organization" || session?.role === "admin";

  const [editingPost, setEditingPost] = useState<{
    id: string;
    title: string;
    category: string;
    content: string;
    imageUrl: string;
    youtubeUrl: string;
  } | null>(null);
  const [editBusy, setEditBusy] = useState(false);

  const openEditPost = (p: Post) => {
    setEditingPost({
      id: p.id,
      title: p.title || "",
      category: p.category || "General Wellness",
      content: p.content || "",
      imageUrl: p.imageUrl || "",
      youtubeUrl: p.youtubeVideoId ? `https://www.youtube.com/watch?v=${p.youtubeVideoId}` : "",
    });
  };

  const handleSavePostEdit = async () => {
    if (!editingPost) return;
    setError("");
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
      setPosts((prev) => prev.map((item) => (item.id === editingPost.id ? { ...item, ...data } : item)));
      setEditingPost(null);
      setNotice("Post updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update post.");
    } finally {
      setEditBusy(false);
    }
  };

  const handleTogglePin = async (p: Post) => {
    setError("");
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
      setPosts((prev) => {
        const updated = prev.map((item) => (item.id === p.id ? { ...item, isPinned: Boolean(data?.isPinned) } : item));
        return [...updated].sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)));
      });
      setNotice(data?.isPinned ? "Post pinned as Official Pinned." : "Post unpinned.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not toggle pin.");
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      const res = await apiFetch(`/community/posts/${encodeURIComponent(postId)}`, { method: "DELETE" });
      if (res.ok) {
        setPosts((prev) => prev.filter((p) => p.id !== postId));
        setNotice("Post deleted.");
      }
    } catch {}
  };

  const loadCommunity = useCallback(async () => {
    setLoading(true);
    try {
      const viewerParam = session?.userId ? `?viewerId=${encodeURIComponent(session.userId)}` : "";
      const [sRes, pRes] = await Promise.all([
        fetch(`${API_URL}/community/stories`),
        fetch(`${API_URL}/community/posts${viewerParam}`),
      ]);
      if (sRes.ok) {
        const sData = await sRes.json();
        if (Array.isArray(sData)) setStories(sData);
      }
      if (pRes.ok) {
        const pData = await pRes.json();
        if (Array.isArray(pData)) setPosts(pData);
      }
    } catch {
      // Non-fatal
    } finally {
      setLoading(false);
    }
  }, [session?.userId]);

  useEffect(() => {
    void loadCommunity();
  }, [loadCommunity]);

  const storyGroups = useMemo<StoryGroup[]>(() => {
    const map = new Map<string, StoryGroup>();
    for (const s of stories) {
      const existing = map.get(s.authorId);
      if (existing) {
        existing.stories.push(s);
      } else {
        map.set(s.authorId, {
          authorId: s.authorId,
          authorName: s.authorName,
          authorRole: s.authorRole,
          specialization: s.specialization,
          stories: [s],
        });
      }
    }
    return Array.from(map.values());
  }, [stories]);

  const activeStory = viewerGroup?.stories[viewerIdx] || null;
  const activeConsultationCta = activeStory ? consultationCta(activeStory) : null;

  // Auto-advance text stories every 8 seconds in the Story Viewer
  useEffect(() => {
    if (!viewerGroup || !activeStory || activeStory.storyType === "video" || activeStory.storyType === "audio") {
      return;
    }
    const timer = setTimeout(() => {
      if (viewerIdx < viewerGroup.stories.length - 1) {
        setViewerIdx((i) => i + 1);
      } else {
        setViewerGroup(null);
      }
    }, 8000);
    return () => clearTimeout(timer);
  }, [viewerGroup, viewerIdx, activeStory]);

  const filteredPosts = useMemo(() => {
    const selectedLabel = TOPICS[activeTab]?.label || "All Discussions";
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((p) => {
      if (selectedLabel !== "All Discussions" && p.category !== selectedLabel) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.content.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [posts, activeTab, searchQuery]);

  const handleCreatePost = async () => {
    setError("");
    setNotice("");
    if (!session) {
      setError("Please sign in to publish a community post.");
      return;
    }
    if (newPostText.trim().length < 5) {
      setError("Post content must be at least 5 characters.");
      return;
    }
    setPosting(true);
    try {
      const res = await apiFetch("/community/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newPostTitle.trim() || newPostText.trim().slice(0, 80),
          category: newPostCategory,
          content: newPostText.trim(),
          imageUrl: newPostImageUrl.trim(),
          youtubeUrl: newPostYoutubeUrl.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.message || "Failed to publish post.");
        return;
      }
      setPosts((prev) => [data, ...prev]);
      setNewPostTitle("");
      setNewPostText("");
      setNewPostImageUrl("");
      setNewPostYoutubeUrl("");
      setNotice("Post published to the community.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish post.");
    } finally {
      setPosting(false);
    }
  };

  const handleToggleLike = async (postId: string) => {
    if (!session) {
      setError("Please sign in to like posts.");
      return;
    }
    try {
      const res = await apiFetch(`/community/posts/${encodeURIComponent(postId)}/like`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setPosts((prev) =>
          prev.map((p) => (p.id === postId ? { ...p, likedByMe: data.likedByMe, likeCount: data.likeCount } : p)),
        );
      }
    } catch {}
  };

  const handleAddComment = async (postId: string) => {
    if (!session) {
      setError("Please sign in to comment.");
      return;
    }
    const text = (commentDrafts[postId] || "").trim();
    if (text.length < 2) return;
    try {
      const res = await apiFetch(`/community/posts/${encodeURIComponent(postId)}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: text }),
      });
      if (res.ok) {
        const created = await res.json();
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId
              ? { ...p, commentCount: p.commentCount + 1, comments: [...(p.comments || []), created] }
              : p,
          ),
        );
        setCommentDrafts((prev) => ({ ...prev, [postId]: "" }));
      }
    } catch {}
  };

  const [photoUploading, setPhotoUploading] = useState(false);

  const handleStoryPhotoUpload = async (file?: File | null) => {
    if (!file) return;
    setError("");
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
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload story photo.");
    } finally {
      setPhotoUploading(false);
    }
  };

  const handleCreateStory = async () => {
    setError("");
    setNotice("");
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
      setStoryDialogOpen(false);
      setNotice("Verified 24-Hour Health Story published.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish story.");
    } finally {
      setStoryBusy(false);
    }
  };

  const handleDeleteStory = async (id: string) => {
    try {
      const res = await apiFetch(`/community/stories/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (res.ok) {
        setStories((prev) => prev.filter((s) => s.id !== id));
        setViewerGroup(null);
      }
    } catch {}
  };

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#F8FBFC", color: "#15384B" }}>
      <Navbar />

      <Box
        sx={{
          position: "relative",
          overflow: "hidden",
          background: "linear-gradient(135deg, #0F2F40 0%, #0D4B54 48%, #07998F 100%)",
          color: "#FFFFFF",
          py: { xs: 5, md: 7 },
          borderBottom: "1px solid rgba(255,255,255,0.12)",
        }}
      >
        <Box
          aria-hidden="true"
          sx={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            background:
              "radial-gradient(circle at 15% 20%, rgba(240,253,250,0.14) 0%, transparent 42%), radial-gradient(circle at 85% 80%, rgba(45,212,191,0.2) 0%, transparent 45%)",
          }}
        />
        <Container maxWidth="lg" sx={{ position: "relative", zIndex: 1 }}>
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.45, ease: "easeOut" }}
          >
            <Stack direction={{ xs: "column", md: "row" }} sx={{ justifyContent: "space-between", alignItems: { md: "center" }, gap: 3 }}>
              <Box sx={{ maxWidth: 680 }}>
                <Chip
                  icon={<VerifiedRoundedIcon sx={{ color: "#2DD4BF !important" }} />}
                  label="MedBridge Verified Community"
                  sx={{
                    mb: 1.75,
                    bgcolor: "rgba(240,253,250,0.14)",
                    color: "#F0FDFA",
                    border: "1px solid rgba(45,212,191,0.35)",
                    fontWeight: 700,
                  }}
                />
                <Typography variant="h3" sx={{ fontWeight: 900, fontSize: { xs: 28, md: 40 }, color: "#FFFFFF", lineHeight: 1.15 }}>
                  Verified Health Stories &amp; Clinical Discussions
                </Typography>
                <Typography sx={{ color: "rgba(240,253,250,0.86)", mt: 1.25, fontSize: { xs: 14.5, md: 16 }, lineHeight: 1.65 }}>
                  Follow 24-hour awareness updates from verified doctors and hospitals, explore pinned clinical guides, and join moderated discussions.
                </Typography>

                {/* Live Quick-Stat Badges */}
                <Stack direction="row" spacing={1.25} useFlexGap sx={{ flexWrap: "wrap", mt: 2.5 }}>
                  {[
                    { label: "Active 24h Stories", count: stories.length },
                    { label: "Verified Contributors", count: storyGroups.length },
                    { label: "Community Discussions", count: posts.length },
                  ].map((stat) => (
                    <Chip
                      key={stat.label}
                      label={`${stat.count} ${stat.label}`}
                      sx={{
                        bgcolor: "rgba(15, 47, 64, 0.55)",
                        color: "#F0FDFA",
                        border: "1px solid rgba(255,255,255,0.2)",
                        fontWeight: 700,
                        fontSize: 12.5,
                      }}
                    />
                  ))}
                </Stack>

                {/* Quick-Filter Jump Chips */}
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", mt: 1.75, alignItems: "center" }}>
                  <Typography sx={{ fontSize: 12, fontWeight: 700, color: "rgba(240,253,250,0.72)", mr: 0.5 }}>
                    Quick Jump:
                  </Typography>
                  {[
                    { label: "Clinical Cases", idx: 1 },
                    { label: "Student Hub", idx: 2 },
                    { label: "AI Insights", idx: 3 },
                  ].map((jump) => (
                    <Chip
                      key={jump.label}
                      label={jump.label}
                      size="small"
                      clickable
                      onClick={() => {
                        setActiveTab(jump.idx);
                        document.getElementById("community-feed")?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });
                      }}
                      sx={{
                        bgcolor: activeTab === jump.idx ? "#2DD4BF" : "rgba(255,255,255,0.12)",
                        color: activeTab === jump.idx ? "#0F2F40" : "#F0FDFA",
                        fontWeight: 700,
                        "&:hover": { bgcolor: "rgba(45,212,191,0.28)" },
                      }}
                    />
                  ))}
                </Stack>
              </Box>

              {/* Role-Smart Primary CTA */}
              <Box sx={{ flexShrink: 0 }}>
                {canPostStory ? (
                  <Button
                    variant="contained"
                    size="large"
                    startIcon={<AddCircleOutlineRoundedIcon />}
                    onClick={() => setStoryDialogOpen(true)}
                    sx={{
                    bgcolor: "#0F2F40",
                      color: "#CCFBF1",
                      "&:hover": { bgcolor: "#25947c" },
                      textTransform: "none",
                      fontWeight: 800,
                      borderRadius: 3,
                      px: 3,
                      py: 1.4,
                      boxShadow: "0 10px 24px rgba(0,0,0,0.2)",
                    }}
                  >
                    + Post Story
                  </Button>
                ) : (
                  <Button
                    variant="contained"
                    size="large"
                    onClick={() =>
                      document.getElementById("stories-bar")?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" })
                    }
                    sx={{ 
                      bgcolor: "#0F2F40",
                      color: "#CCFBF1",
                      "&:hover": { bgcolor: "#25947c" },
                      textTransform: "none",
                      fontWeight: 800,
                      borderRadius: 3,
                      px: 3,
                      py: 1.4,
                      boxShadow: "0 10px 24px rgba(0,0,0,0.2)",
                    }}
                  >
                    Browse Verified Stories
                  </Button>
                )}
              </Box>
            </Stack>
          </motion.div>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ py: 4 }}>
        {error && <Alert severity="error" onClose={() => setError("")} sx={{ mb: 2.5, borderRadius: 2 }}>{error}</Alert>}
        {notice && <Alert severity="success" onClose={() => setNotice("")} sx={{ mb: 2.5, borderRadius: 2 }}>{notice}</Alert>}

        {/* WhatsApp / Instagram-Style Verified Health Stories Bar */}
        <Paper id="stories-bar" elevation={0} sx={{ p: 2.5, mb: 3, borderRadius: 4, border: "1px solid #DCE8ED", bgcolor: "#FFFFFF" }}>
          <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 2 }}>
            <Typography sx={{ fontWeight: 800, fontSize: 15, color: "#15384B" }}>
              24-Hour Verified Health Stories
            </Typography>
            <Typography sx={{ fontSize: 12, color: "#64748B" }}>
              Verified Doctors &amp; Hospitals
            </Typography>
          </Stack>
          <Stack direction="row" spacing={2.5} sx={{ overflowX: "auto", pb: 0.75, alignItems: "flex-start" }}>
            {(() => {
              const hasOwnStoryGroup = Boolean(
                canPostStory && session?.userId && storyGroups.some((g) => g.authorId === session.userId),
              );
              const orderedStoryGroups = hasOwnStoryGroup
                ? [
                    ...storyGroups.filter((g) => g.authorId === session?.userId),
                    ...storyGroups.filter((g) => g.authorId !== session?.userId),
                  ]
                : storyGroups;
              return (
                <>
                  {canPostStory && !hasOwnStoryGroup && (
                    <Stack
                      onClick={() => setStoryDialogOpen(true)}
                      sx={{ alignItems: "center", cursor: "pointer", minWidth: 76, flexShrink: 0 }}
                    >
                      <Box
                        sx={{
                          width: 68,
                          height: 68,
                          borderRadius: "50%",
                          border: "2px dashed #07998F",
                          display: "grid",
                          placeItems: "center",
                          bgcolor: "#F0FDFA",
                          color: "#07998F",
                        }}
                      >
                        <AddRoundedIcon sx={{ fontSize: 30 }} />
                      </Box>
                      <Typography sx={{ fontSize: 12, fontWeight: 700, color: "#07998F", mt: 0.75, textAlign: "center" }}>
                        Your Story
                      </Typography>
                    </Stack>
                  )}
                  {orderedStoryGroups.length === 0 ? (
                    <Typography sx={{ fontSize: 13.5, color: "#64748B", py: 2 }}>
                      No active 24-hour health stories right now.
                    </Typography>
                  ) : (
                    orderedStoryGroups.map((group) => {
                      const isMine = Boolean(canPostStory && session?.userId && group.authorId === session.userId);
                      return (
                        <Stack
                          key={group.authorId}
                          onClick={() => {
                            setViewerGroup(group);
                            setViewerIdx(0);
                          }}
                          sx={{ alignItems: "center", cursor: "pointer", minWidth: 82, maxWidth: 92, flexShrink: 0 }}
                        >
                          <Box sx={{ position: "relative" }}>
                            <Box
                              sx={{
                                p: "3px",
                                borderRadius: "50%",
                                background: "linear-gradient(135deg, #07998F 0%, #10B981 50%, #0EA5E9 100%)",
                                boxShadow: "0 4px 12px rgba(7,153,143,0.22)",
                              }}
                            >
                              <Avatar
                                sx={{
                                  width: 62,
                                  height: 62,
                                  bgcolor: "#FFFFFF",
                                  color: "#07998F",
                                  fontWeight: 800,
                                  fontSize: 18,
                                  border: "2px solid #FFFFFF",
                                }}
                              >
                                {group.authorName.slice(0, 2).toUpperCase()}
                              </Avatar>
                            </Box>
                            {isMine && (
                              <IconButton
                                size="small"
                                aria-label="Add another story"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setStoryDialogOpen(true);
                                }}
                                sx={{
                                  position: "absolute",
                                  right: -2,
                                  bottom: -2,
                                  width: 24,
                                  height: 24,
                                  bgcolor: "#07998F",
                                  color: "#FFFFFF",
                                  border: "2px solid #FFFFFF",
                                  "&:hover": { bgcolor: "#067E76" },
                                }}
                              >
                                <AddRoundedIcon sx={{ fontSize: 15 }} />
                              </IconButton>
                            )}
                          </Box>
                          <Typography noWrap sx={{ width: "100%", fontSize: 12, fontWeight: 700, color: isMine ? "#07998F" : "#15384B", mt: 0.75, textAlign: "center" }}>
                            {isMine ? "Your Story" : group.authorName}
                          </Typography>
                          <Typography sx={{ fontSize: 10.5, color: "#0F766E", fontWeight: 600 }}>
                            {group.stories.length} {group.stories.length === 1 ? "story" : "stories"}
                          </Typography>
                        </Stack>
                      );
                    })
                  )}
                </>
              );
            })()}
          </Stack>
        </Paper>

        {/* Search + Topic Filter */}
        <Paper id="community-feed" elevation={0} sx={{ p: 2, mb: 3, borderRadius: 4, border: "1px solid #DCE8ED", bgcolor: "#FFFFFF" }}>
          {mounted ? (
            <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ alignItems: { md: "center" }, justifyContent: "space-between" }}>
              <Tabs
                value={activeTab}
                onChange={(_e, v) => setActiveTab(v)}
                variant="scrollable"
                scrollButtons="auto"
                sx={{ "& .MuiTab-root": { textTransform: "none", fontWeight: 700, minHeight: 42 } }}
              >
                {TOPICS.map((t) => (
                  <Tab key={t.label} label={t.label} icon={t.icon} iconPosition="start" />
                ))}
              </Tabs>
              <TextField
                size="small"
                placeholder="Search discussions..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchRoundedIcon sx={{ color: "#07998F" }} />
                      </InputAdornment>
                    ),
                  },
                }}
                sx={{ minWidth: { md: 260 } }}
              />
            </Stack>
          ) : (
            <Box sx={{ height: 42 }} />
          )}
        </Paper>

        {/* Create Discussion Post (Only Verified Doctors, Organizations & Admins) */}
        {canPostStory && (
          <Paper elevation={0} sx={{ p: 2.5, mb: 3, borderRadius: 4, border: "1px solid #DCE8ED", bgcolor: "#FFFFFF" }}>
            <Typography sx={{ fontWeight: 800, fontSize: 15, mb: 1.5 }}>
              Start a Community Discussion
            </Typography>
            <Stack spacing={1.5}>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                <TextField
                  size="small"
                  fullWidth
                  label="Discussion Title (optional)"
                  value={newPostTitle}
                  onChange={(e) => setNewPostTitle(e.target.value)}
                />
                <TextField
                  select
                  size="small"
                  label="Topic"
                  value={newPostCategory}
                  onChange={(e) => setNewPostCategory(e.target.value)}
                  sx={{ minWidth: 190 }}
                >
                  {["Clinical Cases", "Student Hub", "AI Insights", "General Wellness"].map((c) => (
                    <MenuItem key={c} value={c}>{c}</MenuItem>
                  ))}
                </TextField>
              </Stack>
              <TextField
                fullWidth
                multiline
                minRows={2}
                placeholder="Share a medical question, study insight, or wellness tip..."
                value={newPostText}
                onChange={(e) => setNewPostText(e.target.value)}
              />
              <Stack spacing={1.25}>
                <Button
                  component="label"
                  variant="outlined"
                  fullWidth
                  disabled={postPhotoUploading || posting}
                  startIcon={postPhotoUploading ? <CircularProgress size={16} /> : <AddPhotoAlternateRoundedIcon />}
                  sx={{
                    py: 1.25,
                    px: 2,
                    borderStyle: "dashed",
                    borderWidth: 1.5,
                    borderRadius: 2,
                    borderColor: "#07998F",
                    color: "#07998F",
                    bgcolor: "rgba(7, 153, 143, 0.03)",
                    textTransform: "none",
                    fontWeight: 700,
                    whiteSpace: "nowrap",
                    "&:hover": { borderStyle: "dashed", borderWidth: 1.5, bgcolor: "rgba(7, 153, 143, 0.08)" },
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
                {newPostImageUrl && (
                  <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 2, bgcolor: "#F8FAFC" }}>
                    <Box
                      component="img"
                      src={newPostImageUrl.startsWith("/uploads/") ? `${API_URL}${newPostImageUrl}` : newPostImageUrl}
                      alt="Post attachment preview"
                      sx={{ width: "100%", maxHeight: 160, objectFit: "contain", borderRadius: 1.5, bgcolor: "rgba(15,23,42,0.04)", mb: 1 }}
                    />
                    <Button
                      size="small"
                      color="error"
                      variant="text"
                      startIcon={<DeleteOutlineRoundedIcon />}
                      onClick={() => setNewPostImageUrl("")}
                      sx={{ textTransform: "none", fontWeight: 700 }}
                    >
                      Remove Photo
                    </Button>
                  </Paper>
                )}
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25}>
                  <TextField
                    size="small"
                    fullWidth
                    label="Or paste Image URL (optional)"
                    value={newPostImageUrl}
                    onChange={(e) => setNewPostImageUrl(e.target.value)}
                  />
                  <TextField
                    size="small"
                    fullWidth
                    label="Optional YouTube Video URL"
                    placeholder="https://www.youtube.com/watch?v=..."
                    value={newPostYoutubeUrl}
                    onChange={(e) => setNewPostYoutubeUrl(e.target.value)}
                  />
                </Stack>
              </Stack>
              <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
                <Button
                  variant="contained"
                  disabled={posting}
                  onClick={() => void handleCreatePost()}
                  startIcon={posting ? <CircularProgress size={16} color="inherit" /> : <SendRoundedIcon />}
                  sx={{ bgcolor: "#07998F", "&:hover": { bgcolor: "#067E76" }, textTransform: "none", fontWeight: 700, borderRadius: 2.5 }}
                >
                  {posting ? "Posting..." : "Publish Post"}
                </Button>
              </Box>
            </Stack>
          </Paper>
        )}

        {/* Feed */}
        {loading ? (
          <Paper variant="outlined" sx={{ p: 5, borderRadius: 4, textAlign: "center" }}>
            <CircularProgress sx={{ color: "#07998F" }} />
          </Paper>
        ) : filteredPosts.length === 0 ? (
          <Paper variant="outlined" sx={{ p: 5, borderRadius: 4, textAlign: "center", borderColor: "#DCE8ED" }}>
            <Typography sx={{ fontWeight: 800, fontSize: 17 }}>No discussions yet</Typography>
            <Typography sx={{ color: "#64748B", mt: 0.75 }}>
              Be the first member to start a real conversation in this topic.
            </Typography>
          </Paper>
        ) : (
          <Stack spacing={2}>
            {filteredPosts.map((post) => (
              <Paper
                key={post.id}
                elevation={0}
                sx={{
                  p: 2.5,
                  borderRadius: 4,
                  border: post.isPinned ? "1.5px solid #07998F" : "1px solid #DCE8ED",
                  bgcolor: post.isPinned ? "#F8FFFE" : "#FFFFFF",
                }}
              >
                <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "flex-start", gap: 1.5, mb: 1.5, flexWrap: "wrap" }}>
                  <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                    <Avatar sx={{ bgcolor: "#E6F7F4", color: "#067C74", fontWeight: 800 }}>
                      {post.authorName.slice(0, 2).toUpperCase()}
                    </Avatar>
                    <Box>
                      <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
                        <Typography sx={{ fontWeight: 800, fontSize: 14.5 }}>{post.authorName}</Typography>
                        {post.authorVerified && <VerifiedRoundedIcon sx={{ fontSize: 16, color: "#07998F" }} />}
                      </Stack>
                      <Typography sx={{ fontSize: 12, color: "#64748B", textTransform: "capitalize" }}>
                        {post.authorRole}{post.specialization ? ` · ${post.specialization}` : ""} · {formatRelative(post.createdAt)}
                      </Typography>
                    </Box>
                  </Stack>
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
                    {post.isPinned && (
                      <Chip
                        icon={<PushPinRoundedIcon sx={{ fontSize: 14 }} />}
                        label="Official Pinned"
                        size="small"
                        sx={{ bgcolor: "#E6F7F4", color: "#067C74", fontWeight: 800 }}
                      />
                    )}
                    <Chip label={post.category} size="small" sx={{ bgcolor: "#F0F5F7", fontWeight: 700 }} />
                  </Stack>
                </Stack>

                <Typography sx={{ fontWeight: 800, fontSize: 16.5, mb: 0.75 }}>{post.title}</Typography>
                <Typography sx={{ fontSize: 14, color: "#334155", lineHeight: 1.65, whiteSpace: "pre-wrap", mb: post.imageUrl || post.youtubeVideoId ? 1.5 : 0 }}>
                  {post.content}
                </Typography>

                {post.imageUrl && (
                  <Box
                    component="img"
                    src={post.imageUrl.startsWith("/uploads/") ? `${API_URL}${post.imageUrl}` : post.imageUrl}
                    alt={post.title}
                    sx={{
                      width: "100%",
                      maxHeight: 360,
                      objectFit: "contain",
                      borderRadius: 2.5,
                      bgcolor: "#F8FAFC",
                      border: "1px solid #E2E8F0",
                      mb: post.youtubeVideoId ? 1.5 : 0,
                    }}
                  />
                )}

                {post.youtubeVideoId && (
                  <Box sx={{ position: "relative", pt: "56.25%", borderRadius: 2.5, overflow: "hidden", bgcolor: "#000" }}>
                    <Box
                      component="iframe"
                      src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(post.youtubeVideoId)}`}
                      title={post.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
                    />
                  </Box>
                )}

                <Divider sx={{ my: 1.75 }} />
                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
                  <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
                    <Button
                      size="small"
                      startIcon={post.likedByMe ? <FavoriteRoundedIcon color="error" /> : <FavoriteBorderRoundedIcon />}
                      onClick={() => void handleToggleLike(post.id)}
                      sx={{ textTransform: "none", color: "#475569", fontWeight: 700 }}
                    >
                      {post.likeCount} Likes
                    </Button>
                    <Button
                      size="small"
                      startIcon={<ChatBubbleOutlineRoundedIcon />}
                      onClick={() => setOpenComments((prev) => ({ ...prev, [post.id]: !prev[post.id] }))}
                      sx={{ textTransform: "none", color: "#475569", fontWeight: 700 }}
                    >
                      {post.commentCount} Comments
                    </Button>
                  </Stack>
                  {session && (session.userId === post.authorId || session.role === "admin") && (
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
                      <Button
                        size="small"
                        startIcon={<EditOutlinedIcon />}
                        onClick={() => openEditPost(post)}
                        sx={{ textTransform: "none", color: "#07998F", fontWeight: 700 }}
                      >
                        Edit
                      </Button>
                      {session.role === "admin" && (
                        <Button
                          size="small"
                          startIcon={<PushPinRoundedIcon />}
                          onClick={() => void handleTogglePin(post)}
                          sx={{ textTransform: "none", color: "#0F766E", fontWeight: 700 }}
                        >
                          {post.isPinned ? "Unpin" : "Pin"}
                        </Button>
                      )}
                      <Button
                        size="small"
                        color="error"
                        startIcon={<DeleteOutlineRoundedIcon />}
                        onClick={() => void handleDeletePost(post.id)}
                        sx={{ textTransform: "none", fontWeight: 700 }}
                      >
                        Delete
                      </Button>
                    </Stack>
                  )}
                </Stack>

                <Collapse in={Boolean(openComments[post.id])}>
                  <Stack spacing={1.25} sx={{ mt: 2, pt: 1.5, borderTop: "1px solid #F1F5F9" }}>
                    {(post.comments || []).map((c) => (
                      <Box key={c.id} sx={{ p: 1.5, borderRadius: 2.5, bgcolor: "#F8FAFC" }}>
                        <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
                          <Typography sx={{ fontWeight: 700, fontSize: 13 }}>{c.authorName}</Typography>
                          {c.authorVerified && <VerifiedRoundedIcon sx={{ fontSize: 14, color: "#07998F" }} />}
                          <Typography sx={{ fontSize: 11.5, color: "#64748B" }}>· {formatRelative(c.createdAt)}</Typography>
                        </Stack>
                        <Typography sx={{ fontSize: 13, color: "#334155", mt: 0.4 }}>{c.content}</Typography>
                      </Box>
                    ))}
                    {session && (
                      <Stack direction="row" spacing={1}>
                        <TextField
                          size="small"
                          fullWidth
                          placeholder="Write a reply..."
                          value={commentDrafts[post.id] || ""}
                          onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))}
                        />
                        <Button
                          variant="contained"
                          size="small"
                          onClick={() => void handleAddComment(post.id)}
                          sx={{ bgcolor: "#07998F", textTransform: "none", fontWeight: 700 }}
                        >
                          Reply
                        </Button>
                      </Stack>
                    )}
                  </Stack>
                </Collapse>
              </Paper>
            ))}
          </Stack>
        )}
      </Container>

      <Footer />

      {/* Interactive WhatsApp/Instagram-Style Story Viewer Modal */}
      <Dialog open={Boolean(viewerGroup && activeStory)} onClose={() => setViewerGroup(null)} maxWidth="sm" fullWidth>
        {viewerGroup && activeStory && (
          <Box sx={{ bgcolor: "#0F172A", color: "#FFFFFF" }}>
            {/* Top Story Progress Segments */}
            <Stack direction="row" spacing={0.75} sx={{ px: 2, pt: 1.5 }}>
              {viewerGroup.stories.map((s, idx) => (
                <LinearProgress
                  key={s.id}
                  variant="determinate"
                  value={idx <= viewerIdx ? 100 : 0}
                  sx={{
                    flex: 1,
                    height: 3.5,
                    borderRadius: 2,
                    bgcolor: "rgba(255,255,255,0.25)",
                    "& .MuiLinearProgress-bar": { bgcolor: "#2DD4BF" },
                  }}
                />
              ))}
            </Stack>

            <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", py: 1.5 }}>
              <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                <Avatar sx={{ width: 36, height: 36, bgcolor: "#07998F", fontWeight: 800, fontSize: 14 }}>
                  {viewerGroup.authorName.slice(0, 2).toUpperCase()}
                </Avatar>
                <Box>
                  <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                    <Typography sx={{ fontWeight: 800, fontSize: 14.5 }}>{viewerGroup.authorName}</Typography>
                    <VerifiedRoundedIcon sx={{ fontSize: 15, color: "#2DD4BF" }} />
                  </Stack>
                  <Typography sx={{ fontSize: 11.5, color: "#94A3B8", textTransform: "capitalize" }}>
                    Verified {viewerGroup.authorRole} · {formatRelative(activeStory.createdAt)}
                  </Typography>
                </Box>
              </Stack>
              <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                {session && (session.userId === activeStory.authorId || session.role === "admin") && (
                  <IconButton
                    aria-label="Delete story"
                    onClick={() => void handleDeleteStory(activeStory.id)}
                    sx={{ color: "#FCA5A5", "&:hover": { color: "#EF4444", bgcolor: "rgba(239,68,68,0.14)" } }}
                  >
                    <DeleteOutlineRoundedIcon />
                  </IconButton>
                )}
                <IconButton aria-label="Close" onClick={() => setViewerGroup(null)} sx={{ color: "#FFFFFF" }}>
                  <CloseRoundedIcon />
                </IconButton>
              </Stack>
            </DialogTitle>

            <DialogContent sx={{ px: 2.5, pb: 2.5 }}>
              {activeStory.storyType === "video" && activeStory.mediaUrl ? (
                <Stack spacing={1.5}>
                  <Box sx={{ position: "relative", pt: "56.25%", borderRadius: 2.5, overflow: "hidden", bgcolor: "#000" }}>
                    <Box
                      component="iframe"
                      src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(activeStory.mediaUrl)}?autoplay=1`}
                      title={activeStory.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
                    />
                  </Box>
                  <Typography sx={{ fontWeight: 800, fontSize: 16 }}>{activeStory.title}</Typography>
                  <Typography sx={{ fontSize: 13.5, color: "#CBD5E1" }}>{activeStory.content}</Typography>
                  <Button
                    component="a"
                    href={`https://www.youtube.com/watch?v=${encodeURIComponent(activeStory.mediaUrl)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    size="small"
                    variant="outlined"
                    startIcon={<OpenInNewRoundedIcon />}
                    sx={{ alignSelf: "flex-start", color: "#2DD4BF", borderColor: "#2DD4BF", textTransform: "none" }}
                  >
                    Open on YouTube
                  </Button>
                </Stack>
              ) : activeStory.storyType === "audio" ? (
                <Box sx={{ p: 3, borderRadius: 3, background: STORY_GRADIENTS.indigo }}>
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1.5 }}>
                    <GraphicEqRoundedIcon sx={{ color: "#A5B4FC" }} />
                    <Typography sx={{ fontWeight: 800, fontSize: 12, letterSpacing: 0.8, textTransform: "uppercase", color: "#C7D2FE" }}>
                      Audio Health Note
                    </Typography>
                  </Stack>
                  <Typography sx={{ fontWeight: 900, fontSize: 20, mb: 1.5 }}>{activeStory.title}</Typography>
                  {activeStory.mediaUrl && (
                    <Box component="audio" controls src={activeStory.mediaUrl} sx={{ width: "100%", mb: 1.5 }} />
                  )}
                  <Typography sx={{ fontSize: 14.5, lineHeight: 1.7, color: "#E0E7FF" }}>{activeStory.content}</Typography>
                </Box>
              ) : (
                <Box
                  sx={{
                    p: 3.5,
                    borderRadius: 3,
                    minHeight: 240,
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center",
                    background: STORY_GRADIENTS[activeStory.theme || "teal"] || STORY_GRADIENTS.teal,
                  }}
                >
                  {activeStory.imageUrl && (
                    <Box
                      component="img"
                      src={activeStory.imageUrl.startsWith("/uploads/") ? `${API_URL}${activeStory.imageUrl}` : activeStory.imageUrl}
                      alt={activeStory.title}
                      sx={{ width: "100%", maxHeight: 340, objectFit: "contain", borderRadius: 2, bgcolor: "rgba(0,0,0,0.35)", mb: 2 }}
                    />
                  )}
                  <Typography sx={{ fontWeight: 900, fontSize: 22, mb: 1.25, lineHeight: 1.25 }}>{activeStory.title}</Typography>
                  <Typography sx={{ fontSize: 15, lineHeight: 1.7, color: "rgba(255,255,255,0.94)" }}>{activeStory.content}</Typography>
                </Box>
              )}

              {/* Smart Action CTA Button */}
              {(activeStory.ctaRoute || activeConsultationCta) && (
                <Button
                  component={Link}
                  href={activeConsultationCta?.href || activeStory.ctaRoute}
                  fullWidth
                  variant="contained"
                  endIcon={<OpenInNewRoundedIcon />}
                  sx={{
                    mt: 2,
                    bgcolor: "#14B8A6",
                    "&:hover": { bgcolor: "#0D9488" },
                    color: "#FFFFFF",
                    fontWeight: 800,
                    textTransform: "none",
                    borderRadius: 2.5,
                    py: 1.1,
                  }}
                >
                  {activeConsultationCta?.label || activeStory.ctaLabel || "Open Action Link"}
                </Button>
              )}

              {/* Left / Right Story Navigation */}
              <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mt: 2 }}>
                <Button
                  size="small"
                  disabled={viewerIdx === 0}
                  onClick={() => setViewerIdx((i) => Math.max(0, i - 1))}
                  startIcon={<ChevronLeftRoundedIcon />}
                  sx={{ color: "#FFFFFF", textTransform: "none" }}
                >
                  Previous
                </Button>
                {session && (session.userId === activeStory.authorId || session.role === "admin") && (
                  <Button
                    size="small"
                    color="error"
                    startIcon={<DeleteOutlineRoundedIcon />}
                    onClick={() => void handleDeleteStory(activeStory.id)}
                    sx={{ textTransform: "none" }}
                  >
                    Delete
                  </Button>
                )}
                <Button
                  size="small"
                  onClick={() => {
                    if (viewerIdx < viewerGroup.stories.length - 1) {
                      setViewerIdx((i) => i + 1);
                    } else {
                      setViewerGroup(null);
                    }
                  }}
                  endIcon={<ChevronRightRoundedIcon />}
                  sx={{ color: "#2DD4BF", textTransform: "none", fontWeight: 700 }}
                >
                  {viewerIdx < viewerGroup.stories.length - 1 ? "Next" : "Done"}
                </Button>
              </Stack>
            </DialogContent>
          </Box>
        )}
      </Dialog>

      {/* Post Verified Story Modal */}
      <Dialog open={storyDialogOpen} onClose={() => setStoryDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 800 }}>Publish 24-Hour Verified Health Story</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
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
            <TextField
              size="small"
              fullWidth
              label="Story Headline"
              value={storyForm.title}
              onChange={(e) => setStoryForm({ ...storyForm, title: e.target.value })}
            />
            {storyForm.storyType !== "text" && (
              <TextField
                size="small"
                fullWidth
                label={storyForm.storyType === "video" ? "YouTube Video URL" : "Audio URL (optional https://...)"}
                value={storyForm.mediaUrl}
                onChange={(e) => setStoryForm({ ...storyForm, mediaUrl: e.target.value })}
              />
            )}
            <TextField
              size="small"
              fullWidth
              multiline
              minRows={3}
              label="Health Awareness Message"
              value={storyForm.content}
              onChange={(e) => setStoryForm({ ...storyForm, content: e.target.value })}
            />
            {storyForm.storyType === "text" && (
              <Stack spacing={1.5}>
                <Button
                  component="label"
                  variant="outlined"
                  fullWidth
                  disabled={photoUploading || storyBusy}
                  startIcon={photoUploading ? <CircularProgress size={16} /> : <AddPhotoAlternateRoundedIcon />}
                  sx={{
                    py: 1.5,
                    px: 2,
                    borderStyle: "dashed",
                    borderWidth: 1.5,
                    borderRadius: 2,
                    borderColor: "#07998F",
                    color: "#07998F",
                    bgcolor: "rgba(7, 153, 143, 0.03)",
                    textTransform: "none",
                    fontWeight: 700,
                    whiteSpace: "nowrap",
                    "&:hover": { borderStyle: "dashed", borderWidth: 1.5, bgcolor: "rgba(7, 153, 143, 0.08)" },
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
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setStoryDialogOpen(false)} sx={{ textTransform: "none" }}>Cancel</Button>
          <Button variant="contained" disabled={storyBusy} onClick={() => void handleCreateStory()} sx={{ bgcolor: "#07998F", textTransform: "none", fontWeight: 700 }}>
            {storyBusy ? "Publishing..." : "Publish Story"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Edit Post Modal */}
      <Dialog open={Boolean(editingPost)} onClose={() => setEditingPost(null)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 800 }}>Edit Community Post</DialogTitle>
        {editingPost && (
          <DialogContent dividers>
            <Stack spacing={1.75} sx={{ pt: 0.5 }}>
              <TextField
                size="small"
                fullWidth
                label="Discussion Title"
                value={editingPost.title}
                onChange={(e) => setEditingPost({ ...editingPost, title: e.target.value })}
              />
              <TextField
                select
                size="small"
                fullWidth
                label="Topic"
                value={editingPost.category}
                onChange={(e) => setEditingPost({ ...editingPost, category: e.target.value })}
              >
                {["Clinical Cases", "Student Hub", "AI Insights", "General Wellness"].map((c) => (
                  <MenuItem key={c} value={c}>{c}</MenuItem>
                ))}
              </TextField>
              <TextField
                size="small"
                fullWidth
                multiline
                minRows={3}
                label="Content"
                value={editingPost.content}
                onChange={(e) => setEditingPost({ ...editingPost, content: e.target.value })}
              />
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
          <Button variant="contained" disabled={editBusy} onClick={() => void handleSavePostEdit()} sx={{ bgcolor: "#07998F", textTransform: "none", fontWeight: 700 }}>
            {editBusy ? "Saving..." : "Save Changes"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
