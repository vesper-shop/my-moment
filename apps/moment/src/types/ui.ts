import type { JSX } from "@solidjs/web";
import type { PhotoItem } from "./photo";

export interface PageHeaderProps {
  title: string;
  subtitle?: JSX.Element;
  actions?: JSX.Element;
  controls?: JSX.Element;
  class?: string;
}

export interface EmptyStateProps {
  title: string;
  description?: JSX.Element;
  action?: JSX.Element;
  class?: string;
}

export interface FactProps {
  label: string;
  icon: JSX.Element;
  children: JSX.Element;
}

export interface PhotoDetailsProps {
  photo: PhotoItem;
}

export interface ShareLinkOptions {
  url: string;
  title?: string;
  successMessage?: string;
}
