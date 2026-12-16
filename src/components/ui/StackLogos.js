import React from "react";
import styled from "styled-components";
import { role } from "../_dossier";
import { STACK_LOGOS } from "./stackLogoPaths";

// A stack name whose logo is that of the product it is part of.
const SAME_LOGO = Object.freeze({
  "Gemini Vision": "Gemini",
  "Claude Code": "Claude",
  "Claude on Bedrock": "Claude",
  "8-GPU K8s": "Kubernetes",
  "ONNX Runtime": "ONNX",
  "AWS CDK": "AWS",
});

const has = (object, key) => typeof key === "string" && Object.prototype.hasOwnProperty.call(object, key);

/**
 * The logo that belongs to a stack name.
 *
 * @param {string} name A name as a project's stack list writes it.
 * @returns {?{box: string, d: string}} The logo's view box and path, or null
 *     for a name that has none.
 */
export const logoFor = (name) => {
  if (has(STACK_LOGOS, name)) return STACK_LOGOS[name];
  if (has(SAME_LOGO, name)) return STACK_LOGOS[SAME_LOGO[name]];
  return null;
};

const List = styled.ul`
  ${role("small")}
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: ${(p) => p.theme.space.xs};
  color: ${(p) => p.theme.stone};

  li {
    display: inline-flex;
    align-items: center;
    gap: ${(p) => p.theme.space.xs};
    padding: ${(p) => p.theme.space["2xs"]} ${(p) => p.theme.space.sm};
    border: 1px solid ${(p) => p.theme.hair};
    border-radius: ${(p) => p.theme.pill};
  }
  svg {
    flex-shrink: 0;
    width: ${(p) => p.theme.space.md};
    height: ${(p) => p.theme.space.md};
    fill: currentColor;
  }
`;

const isName = (value) => typeof value === "string" && value.trim().length > 0;

const shownNames = (items, max) => {
  const names = (Array.isArray(items) ? items : []).filter(isName);
  return Number.isInteger(max) && max > 0 ? names.slice(0, max) : names;
};

// The logo is decoration: the name beside it is the item's text.
const Logo = ({ logo }) => (
  <svg viewBox={logo.box} aria-hidden="true" focusable="false">
    <path d={logo.d} />
  </svg>
);

const Item = ({ name }) => {
  const logo = logoFor(name);
  return (
    <li>
      {logo ? <Logo logo={logo} /> : null}
      {name}
    </li>
  );
};

/**
 * A project's stack as a list: each name with its logo where there is one.
 * A name with no logo is the name alone.
 *
 * @param {{items: Array<string>, max: ?number, className: ?string}} props
 *     `max` cuts the list to its first names; without it the list is whole.
 * @returns {?React.ReactElement} The list, or nothing when it has no names.
 */
const StackLogos = ({ items, max = null, className }) => {
  const names = shownNames(items, max);
  if (names.length === 0) return null;
  return (
    <List className={className} role="list" aria-label="Stack">
      {names.map((name, index) => (
        <Item key={`${index}-${name}`} name={name} />
      ))}
    </List>
  );
};

export default StackLogos;
