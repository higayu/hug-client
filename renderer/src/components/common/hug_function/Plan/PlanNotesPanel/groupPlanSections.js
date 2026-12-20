// Rehype plugin: group sanitized top-level Markdown content by heading.
// Operates on HAST nodes, not raw Markdown or HTML strings.
function headingLevel(node) {
  if (node.type !== "element" || !/^h[1-6]$/.test(node.tagName)) return 0;
  return Number(node.tagName[1]);
}

function isWhitespace(node) {
  return node.type === "text" && !node.value.trim();
}

function isBoldLabel(node) {
  if (node.type !== "element" || node.tagName !== "p") return false;
  const content = node.children.filter((child) => !isWhitespace(child));
  return content.length > 0 &&
    content[0].type === "element" && content[0].tagName === "strong" &&
    (content.length === 1 ||
      (content.length === 2 && content[1].type === "text" && /^\s*[:：]\s*$/.test(content[1].value)));
}

function block(kind, children = []) {
  return {
    type: "element",
    tagName: "div",
    properties: { className: ["plan-notes-block", kind] },
    children,
  };
}

export default function groupPlanSections() {
  return (tree) => {
    if (tree.type !== "root" || !Array.isArray(tree.children)) return;

    const nodes = tree.children;
    const first = nodes.find((node) => !isWhitespace(node));
    // A single opening H1 is a document title rather than a surrounding card,
    // provided the document has other headings or standalone bold labels.
    const title = headingLevel(first || {}) === 1 &&
      nodes.filter((node) => headingLevel(node) === 1).length === 1 &&
      nodes.some((node) => headingLevel(node) > 1 || isBoldLabel(node))
      ? first : null;
    const output = [];
    const stack = [];
    let intro = [];
    let lastHeadingLevel = 0;

    function flushIntro() {
      if (!intro.length) return;
      if (intro.some((node) => !isWhitespace(node))) {
        output.push(block("plan-notes-intro", intro));
      } else {
        output.push(...intro);
      }
      intro = [];
    }

    for (const node of nodes) {
      if (node === title) {
        flushIntro();
        output.push(node);
        lastHeadingLevel = 1;
        continue;
      }

      const realLevel = headingLevel(node);
      const boldLabel = !realLevel && isBoldLabel(node);
      if (realLevel || boldLabel) {
        const level = realLevel || Math.max(2, lastHeadingLevel + 1);
        if (realLevel) lastHeadingLevel = realLevel;
        flushIntro();
        while (stack.length && stack[stack.length - 1].level >= level) stack.pop();

        const heading = boldLabel ? {
          ...node,
          properties: {
            ...node.properties,
            className: ["plan-notes-block-label"],
          },
        } : node;
        const section = block("plan-notes-section", [heading]);
        const parent = stack[stack.length - 1]?.section.children || output;
        parent.push(section);
        stack.push({ level, section });
      } else if (stack.length) {
        stack[stack.length - 1].section.children.push(node);
      } else {
        intro.push(node);
      }
    }

    flushIntro();
    tree.children = output;
  };
}
