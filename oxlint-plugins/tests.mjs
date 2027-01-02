const getCallee = ({ callee }) => callee.property?.name ?? callee.name ?? '';

// query* returns null instead of throwing, so it never makes waitFor retry.
const canThrow = (node) =>
  node.type === 'ThrowStatement' ||
  node.type === 'AwaitExpression' ||
  (node.type === 'CallExpression' && !/^query/.test(getCallee(node)));

const some = (node, visitorKeys, test) =>
  test(node) ||
  (visitorKeys[node.type] ?? []).some((key) =>
    [node[key]].flat().some((child) => child && some(child, visitorKeys, test)),
  );

// waitFor only retries while its callback throws. One that returns false
// passes on the first try, so the test can't fail.
const waitForAssertion = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      missing:
        'waitFor passes as soon as its callback returns, even when it returns false. Put an assertion in it, as in `waitFor(() => expect(called).toBe(true))`.',
    },
  },
  create(context) {
    return {
      CallExpression(node) {
        const [callback] = node.arguments;

        if (
          getCallee(node) !== 'waitFor' ||
          !['ArrowFunctionExpression', 'FunctionExpression'].includes(
            callback?.type,
          )
        ) {
          return;
        }

        if (!some(callback.body, context.sourceCode.visitorKeys, canThrow)) {
          context.report({ node: callback, messageId: 'missing' });
        }
      },
    };
  },
};

export default {
  meta: { name: 'tests' },
  rules: { 'wait-for-assertion': waitForAssertion },
};
