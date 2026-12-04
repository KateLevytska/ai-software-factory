// Static template checks; meaning and the assembled page remain review/QA responsibilities.
const { getTemplateParserServices } = require('@angular-eslint/utils');

const isHeading = name => /^h[1-6]$/.test(name);
const isHeadingRole = node =>
  [...node.attributes, ...node.inputs].some(
    attribute =>
      attribute.name === 'role' &&
      String(
        typeof attribute.value === 'string' ? attribute.value : (attribute.value?.ast?.value ?? '')
      )
        .toLowerCase()
        .split(/\s+/)
        .includes('heading')
  );
const hasAttribute = (node, name) =>
  [...node.attributes, ...node.inputs].some(attribute => attribute.name === name);

function createRule(message, inspect) {
  return {
    meta: { type: 'problem', schema: [], messages: { invalid: message } },
    create(context) {
      const services = getTemplateParserServices(context);
      return {
        Element(node) {
          if (inspect(node))
            context.report({
              loc: services.convertNodeSourceSpanToLoc(node.sourceSpan),
              messageId: 'invalid',
            });
        },
      };
    },
  };
}

module.exports = {
  rules: {
    'image-alt': createRule(
      'An <img> needs alt (alt="" for a decorative image).',
      node => node.name === 'img' && !hasAttribute(node, 'alt')
    ),
    'anchor-target': createRule(
      'Use href or routerLink for navigation; use a <button> for an action.',
      node => node.name === 'a' && !hasAttribute(node, 'href') && !hasAttribute(node, 'routerLink')
    ),
    'native-heading': createRule(
      'Use a semantic <h1>–<h6> for a heading, rather than role="heading" on another tag.',
      node => !isHeading(node.name) && isHeadingRole(node)
    ),
    'heading-content': createRule(
      'A heading needs text content; whitespace alone is empty.',
      node =>
        isHeading(node.name) &&
        !['textContent', 'innerText', 'innerHTML', 'innerHtml'].some(name =>
          hasAttribute(node, name)
        ) &&
        node.children.every(child => typeof child.value === 'string' && child.value.trim() === '')
    ),
  },
};
