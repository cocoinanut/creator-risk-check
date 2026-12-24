"use client";
import { cloneElement, isValidElement, type ReactNode, type ReactElement } from "react";
import { translate, type Language } from "./translate";

// Keep stable demo IDs and stored review codes, even for records created before the English release.
export function localizeTree(node: ReactNode, language: Language): ReactNode {
  if (typeof node === "string") return translate(node, language);
  if (Array.isArray(node))
    return node.map((child) => localizeTree(child, language));
  if (!isValidElement(node)) return node;
  const element = node as ReactElement<Record<string, unknown>>;
  if (element.props["data-no-translate"]) return node;
  const next: Record<string, unknown> = {};
  for (const name of ["title", "placeholder", "aria-label", "alt"]) {
    if (typeof element.props[name] === "string")
      next[name] = translate(element.props[name] as string, language);
  }
  if ("children" in element.props)
    next.children = localizeTree(element.props.children as ReactNode, language);
  return cloneElement(element, next);
}
export function Localized({ children }: { children: ReactNode }) {
  return localizeTree(children, "en");
}
