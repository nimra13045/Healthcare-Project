"use client";
import { Autocomplete, TextField } from "@mui/material";
import type { SxProps, Theme } from "@mui/material";

export default function SearchOption({
  options,
  value,
  onChange,
  label,
  allLabel,
  freeSolo = false,
  required = false,
  sx,
  error,
  helperText,
  compact = false,
  widePopup = false,
  hideLongValueHint = false,
  externalLabel = false,
  disabled = false,
}: {
  options: string[];
  value: string;
  onChange: (value: string) => void;
  label: string;
  allLabel?: string;
  freeSolo?: boolean;
  required?: boolean;
  sx?: SxProps<Theme>;
  error?: boolean;
  helperText?: string;
  compact?: boolean;
  widePopup?: boolean;
  hideLongValueHint?: boolean;
  externalLabel?: boolean;
  disabled?: boolean;
}) {
  return (
    <Autocomplete
      disabled={disabled}
      fullWidth
      size="small"
      freeSolo={freeSolo}
      value={value || null}
      options={allLabel ? ["", ...options] : options}
      getOptionLabel={(option) => option || allLabel || ""}
      onChange={(_, next) => onChange(next === allLabel ? "" : next || "")}
      onInputChange={(_, next, reason) => {
        if (freeSolo && reason === "input") onChange(next);
      }}
      slotProps={{
        ...(widePopup && {
          popper: {
            // Override MUI's inline anchor width only on the open popup.
            style: {
              width: "min(360px, calc(100vw - 24px))",
              maxWidth: "calc(100vw - 24px)",
            },
            placement: "bottom-start" as const,
            modifiers: [
              {
                name: "preventOverflow",
                options: { padding: 12, rootBoundary: "viewport" },
              },
            ],
          },
        }),
        listbox: {
          sx: {
            maxHeight: 280,
            "& .MuiAutocomplete-option": {
              whiteSpace: "normal",
              overflowWrap: "normal",
              wordBreak: "normal",
              textOverflow: "clip",
              height: "auto",
            },
          },
        },
      }}
      sx={{
        minWidth: 0,
        "& .MuiInputBase-root": {
          fontSize: "0.9rem",
          color: "#15384B",
          ...(compact && { minWidth: 0, flexWrap: "nowrap" }),
        },
        ...(compact && {
          "& .MuiAutocomplete-input": {
            minWidth: "0 !important",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          },
        }),
        "& .MuiFormHelperText-root": {
          whiteSpace: "normal",
          overflowWrap: "normal",
        },
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          suppressHydrationWarning
          label={compact || externalLabel ? undefined : label}
          placeholder={compact ? label : allLabel}
          required={required}
          error={error}
          sx={sx}
          variant={compact ? "standard" : "outlined"}
          slotProps={
            compact
              ? {
                  ...params.slotProps,
                  input: { ...params.slotProps.input, disableUnderline: true },
                  htmlInput: {
                    ...params.slotProps.htmlInput,
                    suppressHydrationWarning: true,
                    "aria-label": label,
                    title: value || allLabel,
                  },
                }
              : externalLabel
                ? {
                    ...params.slotProps,
                    htmlInput: {
                      ...params.slotProps.htmlInput,
                      suppressHydrationWarning: true,
                      "aria-label": label,
                      title: value || allLabel,
                    },
                  }
                : {
                    ...params.slotProps,
                    htmlInput: {
                      ...params.slotProps.htmlInput,
                      suppressHydrationWarning: true,
                    },
                  }
          }
          helperText={
            helperText ||
            (!hideLongValueHint && !compact && value.length > 22
              ? value
              : undefined)
          }
        />
      )}
    />
  );
}
