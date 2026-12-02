import React from "react";

// Text between two pairs of asterisks, as short as it can be.
const STRONG = /\*\*(.+?)\*\*/g;

/**
 * Splits copy into its plain and strong parts. Text between two pairs of
 * asterisks is strong; a pair with no partner stays as written.
 *
 * @param {?string} text The copy, as the project data writes it.
 * @returns {Array<{text: string, strong: boolean}>} The parts, in order. None
 *     for empty or missing copy.
 */
export const richParts = (text) => {
  if (text === null || text === undefined) return [];
  return String(text)
    .split(STRONG)
    .map((part, index) => ({ text: part, strong: index % 2 === 1 }))
    .filter((part) => part.text.length > 0);
};

/**
 * Copy with its strong spans set in the stronger weight. Every part is
 * rendered as text, so markup in the copy is shown as the characters it is.
 *
 * @param {{text: ?string}} props
 * @returns {React.ReactElement}
 */
export const Rich = ({ text }) => (
  <>
    {richParts(text).map((part, index) =>
      part.strong ? <strong key={`${index}-${part.text}`}>{part.text}</strong> : part.text
    )}
  </>
);

export default Rich;
