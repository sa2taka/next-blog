import type { MarkdownHeading } from 'astro';

export type HeadingSection = {
  heading: MarkdownHeading;
  subheadings: MarkdownHeading[];
};

/**
 * 見出しを、h2 とそれに続く h3 の組にまとめる。h4 以下は含めない。
 * 前に h2 がない h3 は、単独の組にする。
 */
export const groupHeadings = (headings: MarkdownHeading[]): HeadingSection[] =>
  headings
    .filter(({ depth }) => depth <= 3)
    .reduce<HeadingSection[]>((sections, heading) => {
      const parent = sections.at(-1);
      if (heading.depth === 3 && parent?.heading.depth === 2) {
        parent.subheadings.push(heading);
      } else {
        sections.push({ heading, subheadings: [] });
      }
      return sections;
    }, []);
