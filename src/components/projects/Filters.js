import React from "react";
import styled from "styled-components";
import Icon from "../ui/Icon";
import { Toggle } from "./parts";
import { ALL } from "./useWorkQuery";

// The icon on the chip that shows every domain.
const ALL_ICON = "layer-group";

const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${(p) => p.theme.space.xs};
  margin-bottom: ${(p) => p.theme.space.xl};
`;

/**
 * The chips that filter the work by domain: All, then one for each domain.
 * Each is a toggle button that says whether it is pressed; its icon is
 * decoration beside its words.
 *
 * @param {{categories: Array<{id: string, label: string, icon: string}>, active: string,
 *     onPick: function(string): void, allRef: ?React.Ref<HTMLButtonElement>}} props
 *     `active` is the pressed chip: a domain's id, or ALL. `onPick` is given
 *     the id of the chip pressed. `allRef` reaches the All chip, for a page
 *     that has to send focus there.
 * @returns {React.ReactElement}
 */
const Filters = ({ categories, active, onPick, allRef = null }) => (
  <Row role="group" aria-label="Filter the work by domain">
    <Toggle ref={allRef} type="button" aria-pressed={active === ALL} onClick={() => onPick(ALL)}>
      <Icon name={ALL_ICON} />
      All
    </Toggle>
    {categories.map((category) => (
      <Toggle key={category.id} type="button" aria-pressed={active === category.id} onClick={() => onPick(category.id)}>
        <Icon name={category.icon} />
        {category.label}
      </Toggle>
    ))}
  </Row>
);

export default Filters;
