// base.css sets `* { flex-shrink: 0 }`, so a flex child keeps its full text
// width unless it opts back in. On its own, `truncate`, `line-clamp-*` or
// `min-w-0` does nothing in a flex row: long text runs out of the container.
// Only parents and classes visible in the same JSX are checked.
const CLASS_HELPERS = new Set(['classNames', 'classnames', 'clsx']);

const LONG_TEXT_LENGTH = 30;

const variant = '(?:\\S+:)?!?';
const isFlex = new RegExp(`^${variant}(?:inline-)?flex$`);
const isNotRow = new RegExp(
  `^${variant}(?:flex-col.*|flex-wrap.*|grid|block|hidden|contents|overflow-(?:x-)?(?:auto|scroll))$`,
);
const isClipped = new RegExp(`^${variant}(?:truncate|line-clamp-.+)$`);
const isFixedLine = new RegExp(`^${variant}whitespace-nowrap$`);
const isSized = new RegExp(
  `^${variant}(?:shrink(?:-.+)?|flex-(?:1|auto|initial|shrink.*|none|\\[.+)|basis-.+|w-.+|max-w-.+|size-.+|absolute|fixed|sr-only|contents)$`,
);

const createClasses = () => ({
  always: [],
  sometimes: [],
  // Part of the value cannot be read statically.
  isPartial: false,
});

const collect = (node, classes, isConditional = false) => {
  const add = (value) =>
    (isConditional ? classes.sometimes : classes.always).push(
      ...value.split(/\s+/).filter(Boolean),
    );

  switch (node?.type) {
    case 'Literal':
      if (typeof node.value === 'string') {
        add(node.value);
      }
      break;
    case 'TemplateLiteral':
      node.quasis.forEach((quasi) => add(quasi.value.raw));
      node.expressions.forEach((item) => collect(item, classes, true));
      break;
    case 'JSXExpressionContainer':
      collect(node.expression, classes, isConditional);
      break;
    case 'ConditionalExpression':
      collect(node.consequent, classes, true);
      collect(node.alternate, classes, true);
      break;
    case 'LogicalExpression':
      collect(node.right, classes, true);
      break;
    case 'CallExpression':
      if (CLASS_HELPERS.has(node.callee.name)) {
        node.arguments.forEach((item) => collect(item, classes, isConditional));
      } else {
        classes.isPartial = true;
      }
      break;
    default:
      classes.isPartial = true;
  }

  return classes;
};

const getAttribute = (element, name) =>
  element.openingElement.attributes.find(
    (attribute) =>
      attribute.type === 'JSXAttribute' && attribute.name.name === name,
  );

const getClasses = (element) => {
  const attribute = getAttribute(element, 'className');

  return attribute
    ? collect(attribute.value, createClasses())
    : createClasses();
};

const someClass = ({ always, sometimes }, pattern) =>
  [...always, ...sometimes].some((name) => pattern.test(name));

const getParentElement = (node) => {
  let { parent } = node;

  while (
    [
      'JSXExpressionContainer',
      'JSXFragment',
      'LogicalExpression',
      'ConditionalExpression',
    ].includes(parent?.type)
  ) {
    parent = parent.parent;
  }

  return parent?.type === 'JSXElement' ? parent : undefined;
};

// Any other component may set `flex-col` inside, as Modal.Body does.
const isFlexRow = (element) => {
  const { type, name } = element.openingElement.name;
  const classes = getClasses(element);

  return (
    (name === 'FlexRow' ||
      (type === 'JSXIdentifier' &&
        /^[a-z]/.test(name) &&
        classes.always.some((item) => isFlex.test(item)))) &&
    !someClass(classes, isNotRow)
  );
};

const isRendered = (child) =>
  child.type === 'JSXText'
    ? child.value.trim() !== ''
    : child.expression?.type !== 'JSXEmptyExpression';

const hasLongText = (element) =>
  element.children.some(
    (child) =>
      child.type === 'JSXText' &&
      child.value.replace(/\s+/g, ' ').trim().length >= LONG_TEXT_LENGTH,
  );

const overflow = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      clipped:
        "This can't shrink, so its text overflows the flex row instead of being cut: base.css sets `flex-shrink: 0` on everything. Add `shrink` or `flex-1`.",
      minWidth:
        '`min-w-0` does nothing here: base.css sets `flex-shrink: 0` on everything. Add `shrink` or `flex-1`.',
      text: "This text can't shrink, so it overflows the flex row instead of wrapping: base.css sets `flex-shrink: 0` on everything. Add `shrink` or `flex-1`.",
    },
  },
  create(context) {
    return {
      JSXElement(node) {
        const classes = getClasses(node);

        if (
          classes.isPartial ||
          someClass(classes, isSized) ||
          // The Typography prop, which adds `shrink` itself.
          getAttribute(node, 'truncate')
        ) {
          return;
        }

        const parent = getParentElement(node);

        if (!parent || !isFlexRow(parent)) {
          return;
        }

        const report = (messageId) =>
          context.report({ node: node.openingElement, messageId });

        if (someClass(classes, isClipped)) {
          report('clipped');
        } else if (classes.always.includes('min-w-0')) {
          report('minWidth');
        } else if (
          hasLongText(node) &&
          !someClass(classes, isFixedLine) &&
          parent.children.filter(isRendered).length > 1
        ) {
          report('text');
        }
      },
    };
  },
};

export default {
  meta: { name: 'flex-shrink' },
  rules: { overflow },
};
