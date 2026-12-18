import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Without the token names, tailwind-merge reads `text-button` as a colour and drops it beside `text-ink`.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: [
        "page-title",
        "section",
        "block-title",
        "wordmark",
        "button",
        "button-small",
        "label",
        "tag",
        "code",
        "stamp",
        "body",
        "ui",
        "small",
      ],
      spacing: [
        "space-1",
        "space-2",
        "space-3",
        "space-4",
        "line",
        "space-6",
        "space-8",
        "control",
        "control-small",
        "icon",
        "icon-small",
      ],
      radius: ["card", "tab"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
