const getName = (element) => element.openingElement.name.name;

const hasAttribute = (element, name) =>
  element.openingElement.attributes.some(
    (attribute) =>
      attribute.type === 'JSXAttribute' && attribute.name.name === name,
  );

const wrappers = new Set([
  'JSXExpressionContainer',
  'LogicalExpression',
  'ConditionalExpression',
]);

const getParentElement = (node) => {
  let { parent } = node;

  while (wrappers.has(parent?.type)) {
    parent = parent.parent;
  }

  return parent?.type === 'JSXElement' ? parent : undefined;
};

// A trigger hands its handlers, ref and state to its direct child. Link is
// next/link in legacyBehavior, which drops them.
const noTriggerAroundLink = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      dropped:
        'Link drops the props {{trigger}} passes to its child, so the trigger never opens or its handlers never run. Put TooltipLinkWrapper around the Link, or drop `asChild`.',
    },
  },
  create(context) {
    return {
      JSXElement(node) {
        if (getName(node) !== 'Link') {
          return;
        }

        const parent = getParentElement(node);

        if (
          parent &&
          (getName(parent) === 'Tooltip' || hasAttribute(parent, 'asChild'))
        ) {
          context.report({
            node: node.openingElement,
            messageId: 'dropped',
            data: { trigger: getName(parent) },
          });
        }
      },
    };
  },
};

const isUrlBase = (node) =>
  /url$|origin$/i.test(node?.name ?? node?.callee?.name ?? '');

const unwrap = (node) =>
  node.type === 'ChainExpression' ? node.expression : node;

// A user without a username is reached by id, so `/${user.username}` alone
// links to /null or /undefined. The type can't tell: a template literal
// accepts both.
const usernameFallback = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      missing:
        'The username can be empty, which makes this URL /null or /undefined. Fall back to the id, as in `user.username || user.id`.',
    },
  },
  create(context) {
    const normalize = (node) =>
      context.sourceCode.getText(node).replace(/\?\./g, '.');

    const isGuarded = (node, path) => {
      for (
        let child = node, { parent } = node;
        parent;
        child = parent, { parent } = parent
      ) {
        const test =
          (parent.type === 'IfStatement' ||
            parent.type === 'ConditionalExpression') &&
          parent.consequent === child
            ? parent.test
            : parent.type === 'LogicalExpression' &&
              parent.operator === '&&' &&
              parent.right === child &&
              parent.left;

        if (test && normalize(test).includes(path)) {
          return true;
        }
      }

      return false;
    };

    return {
      TemplateLiteral(node) {
        node.expressions.forEach((expression, index) => {
          const member = unwrap(expression);

          if (
            member.type !== 'MemberExpression' ||
            member.property.name !== 'username'
          ) {
            return;
          }

          const before = node.quasis[index].value.raw;
          const startsPath =
            before.endsWith('/') ||
            (before === '' && isUrlBase(node.expressions[index - 1]));

          if (startsPath && !isGuarded(node, normalize(member))) {
            context.report({ node: expression, messageId: 'missing' });
          }
        });
      },
    };
  },
};

export default {
  meta: { name: 'links' },
  rules: {
    'no-trigger-around-link': noTriggerAroundLink,
    'username-fallback': usernameFallback,
  },
};
