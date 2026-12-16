import React from "react";
import { Block, Shell, Lnk, NewTab } from "./_dossier";
import { Beside, Primary } from "./ui/layout";
import { EMAIL, GITHUB_URL, GITLAB_URL, PHONE, PHONE_URL } from "./site";
import { CONTACT_ID } from "../navigation/routes";

/**
 * The close of the page: its heading beside one sentence, the one action,
 * and the other ways to reach me. The button says what it does; the address
 * is written out beside it, where it can be selected and copied by hand.
 *
 * @returns {React.ReactElement}
 */
const Contact = () => (
  <Block id={CONTACT_ID} aria-labelledby="contact-h" $gap="l">
    <Shell>
      <Beside>
        <div className="head">
          <h2 id="contact-h">Contact</h2>
        </div>
        <div className="body">
          <p className="statement">Open to building the next one.</p>
          <div className="row">
            <Primary href={`mailto:${EMAIL}`}>Email me</Primary>
            <span className="address">{EMAIL}</span>
          </div>
          <div className="row">
            <Lnk className="reach" href={PHONE_URL}>
              {PHONE}
            </Lnk>
            <Lnk className="reach" href={GITHUB_URL} target="_blank" rel="noreferrer noopener">
              GitHub
              <NewTab />
            </Lnk>
            <Lnk className="reach" href={GITLAB_URL} target="_blank" rel="noreferrer noopener">
              GitLab
              <NewTab />
            </Lnk>
          </div>
        </div>
      </Beside>
    </Shell>
  </Block>
);

export default Contact;
