import React from "react";

/**
 * Keeps one part's failure from blanking the page. The error is logged for
 * the developer; the reader sees `fallback`, a written message, never the error.
 *
 * Given a `resetKey`, the boundary tries its children again when the key
 * changes: the layout passes the address, so a reader who leaves a page that
 * failed gets the next page, not the message again. With no `resetKey` a
 * failure stands until the page is loaded again.
 */
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false, key: props.resetKey };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  // A new key is a new start. The key is kept beside the failure, so the
  // render that fails under a key is not tried a second time under it.
  static getDerivedStateFromProps(props, state) {
    return props.resetKey === state.key ? null : { failed: false, key: props.resetKey };
  }

  componentDidCatch(error, info) {
    console.error("A section failed to render", error, info);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export default ErrorBoundary;
