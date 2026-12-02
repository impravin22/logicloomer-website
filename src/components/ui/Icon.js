import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { ICONS } from "./fontawesome";

/** The names Icon can draw, in alphabetical order. */
export const ICON_NAMES = Object.freeze(Object.keys(ICONS));

const iconFor = (name) =>
  typeof name === "string" && Object.prototype.hasOwnProperty.call(ICONS, name) ? ICONS[name] : null;

const spokenLabel = (label) => (typeof label === "string" && label.trim().length > 0 ? label.trim() : null);

/**
 * The one way an icon gets onto a page: the app imports Font Awesome only
 * through this module and the set-up beside it, so the stylesheet opt-out
 * runs before any icon draws.
 *
 * An icon beside its words is decoration, and is hidden from screen readers:
 * that is the default. An icon standing alone takes a `label`, and is then
 * an image with that accessible name.
 *
 * @param {{name: string, label: ?string, className: ?string}} props `name`
 *     is one of ICON_NAMES.
 * @returns {?React.ReactElement} The icon, or nothing for a name not listed.
 */
const Icon = ({ name, label = null, className }) => {
  const icon = iconFor(name);
  if (!icon) return null;
  const spoken = spokenLabel(label);
  const reading = spoken
    ? { role: "img", "aria-label": spoken, "aria-hidden": undefined }
    : { "aria-hidden": "true" };
  return <FontAwesomeIcon icon={icon} className={className} focusable="false" fixedWidth {...reading} />;
};

export default Icon;
