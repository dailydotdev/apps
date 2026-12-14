// Modules too large for a page bundle. A static import pulls the module into
// every page that reaches the importing file, routes the page prefetches
// included, so they may only be loaded with import(). Type imports are free.
const matches = (source, module) =>
  source === module ||
  source.startsWith(`${module}/`) ||
  source.endsWith(`/${module}`);

const isTypeOnly = (node) =>
  node.importKind === 'type' ||
  node.exportKind === 'type' ||
  (node.specifiers?.length > 0 &&
    node.specifiers.every(
      (specifier) =>
        specifier.importKind === 'type' || specifier.exportKind === 'type',
    ));

const noStaticHeavyImport = {
  meta: {
    type: 'problem',
    schema: [
      {
        type: 'object',
        properties: { modules: { type: 'array', items: { type: 'string' } } },
        additionalProperties: false,
      },
    ],
    messages: {
      heavy:
        "'{{source}}' is too large for a page bundle. Load it with import() where it is used (see EmojiPicker.tsx), or import only its types.",
    },
  },
  create(context) {
    const modules = context.options[0]?.modules ?? [];
    const check = (node) => {
      const source = node.source?.value;
      if (
        typeof source !== 'string' ||
        isTypeOnly(node) ||
        !modules.some((module) => matches(source, module))
      ) {
        return;
      }
      context.report({ node, messageId: 'heavy', data: { source } });
    };

    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
    };
  },
};

export default {
  meta: { name: 'page-weight' },
  rules: { 'no-static-heavy-import': noStaticHeavyImport },
};
