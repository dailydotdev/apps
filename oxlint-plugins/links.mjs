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

// `webappUrl` is "/" on the webapp and a full address only in the extension.
const isWebappUrl = (node) =>
  node?.name === 'webappUrl' ||
  node?.property?.name === 'NEXT_PUBLIC_WEBAPP_URL';

const startsWithWebappUrl = (node) => {
  switch (node?.type) {
    case 'TemplateLiteral':
      return (
        node.quasis[0].value.raw === '' && isWebappUrl(node.expressions[0])
      );
    case 'LogicalExpression':
      return startsWithWebappUrl(node.left) || startsWithWebappUrl(node.right);
    case 'ConditionalExpression':
      return (
        startsWithWebappUrl(node.consequent) ||
        startsWithWebappUrl(node.alternate)
      );
    default:
      return isWebappUrl(node);
  }
};

// Where a path is no use: `link` is what people share or copy, `url` and
// `canonical` are read by other sites, and `new URL` throws without a base.
const absoluteNames = new Set(['link', 'url', 'canonical']);

const absoluteUrl = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      relative:
        'This needs a full address, but `webappUrl` is only "/" on the webapp. Use getAbsoluteWebappUrl() for links people share, or getAppOrigin() in page metadata.',
    },
  },
  create(context) {
    const check = (node) => {
      if (startsWithWebappUrl(node)) {
        context.report({ node, messageId: 'relative' });
      }
    };

    return {
      Property(node) {
        if (absoluteNames.has(node.key.name)) {
          check(node.value);
        }
      },
      JSXAttribute(node) {
        if (absoluteNames.has(node.name.name)) {
          check(node.value?.expression);
        }
      },
      NewExpression(node) {
        if (node.callee.name === 'URL' && node.arguments.length === 1) {
          check(node.arguments[0]);
        }
      },
    };
  },
};

export default {
  meta: { name: 'links' },
  rules: {
    'no-trigger-around-link': noTriggerAroundLink,
    'username-fallback': usernameFallback,
    'absolute-url': absoluteUrl,
  },
};
