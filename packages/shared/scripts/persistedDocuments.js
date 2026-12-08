/* eslint-disable @typescript-eslint/no-var-requires, no-use-before-define */
// Statically resolves every GraphQL operation the client sends, so the build
// can register them with the API and replace their text with a reference.
// The documents are plain template literals composed from fragments, enums and
// small helper functions, so this walks the TypeScript AST and evaluates the
// subset of expressions they use. Anything it cannot evaluate is left alone and
// keeps shipping (and sending) its full text; `unresolved` and `skipped` list
// those, and `src/graphql/persistedDocuments.spec.ts` keeps both empty.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const ts = require('typescript');
const { parse } = require('graphql');

const REPO_ROOT = path.resolve(__dirname, '../../..');
const SHARED_SRC = path.join(REPO_ROOT, 'packages/shared/src');

const DEFAULT_ROOTS = [
  SHARED_SRC,
  path.join(REPO_ROOT, 'packages/webapp'),
  path.join(REPO_ROOT, 'packages/extension/src'),
];

const IGNORED_DIRS = new Set([
  'node_modules',
  '.next',
  'dist',
  'out',
  'public',
  '__tests__',
  '__mocks__',
  'mock',
  'mocks',
  'stories',
  'test',
]);

const SOURCE_FILE = /\.(ts|tsx)$/;
const IGNORED_FILE = /\.(spec|test|stories)\.tsx?$|\.d\.ts$/;
const EXTENSIONS = ['.ts', '.tsx', '/index.ts', '/index.tsx'];

// Starts with `#`, a GraphQL comment, so a reference that ever reaches the API
// as query text parses as an empty document and runs nothing.
const REFERENCE_PREFIX = '#persisted:';

const hashDocument = (text) =>
  crypto.createHash('sha256').update(text, 'utf8').digest('hex');

// A sha256 prefix: the bundle carries one per document and hex digests do not
// compress, so the full 64 characters would win back much of the text's gzip
// savings. 64 bits leave collisions to the check in `extract`.
const REFERENCE_ID_LENGTH = 16;

const toReferenceId = (hash) => hash.slice(0, REFERENCE_ID_LENGTH);

// Subscriptions go over the websocket, which only takes text.
const SUBSCRIPTION = 'subscription';

const getNamedType = (type) =>
  type.kind === 'NamedType' ? type.name.value : getNamedType(type.type);

// A request with a file goes as multipart form data, which the client sends
// untouched instead of by hash, so these documents keep their text in the
// bundle. They are still registered: without a file they go as JSON, by the
// hash of that text.
const UPLOAD_TYPES = new Set([
  'Upload',
  // Input types of the API with a file inside.
  'ParseOpportunityInput',
  'ReimportOpportunityInput',
]);

const uploadsFiles = (operation) =>
  (operation.variableDefinitions ?? []).some(({ type }) =>
    UPLOAD_TYPES.has(getNamedType(type)),
  );

class Unresolvable extends Error {}

const getLine = (mod, node) =>
  mod.sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1;

const fail = (reason) => {
  throw new Unresolvable(reason);
};

const listFiles = (dir, files = []) => {
  if (!fs.existsSync(dir)) {
    return files;
  }

  fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      if (!IGNORED_DIRS.has(entry.name)) {
        listFiles(fullPath, files);
      }

      return;
    }

    if (SOURCE_FILE.test(entry.name) && !IGNORED_FILE.test(entry.name)) {
      files.push(fullPath);
    }
  });

  return files;
};

// eslint-disable-next-line no-bitwise
const isConstList = (list) => (list.flags & ts.NodeFlags.Const) !== 0;

const unwrap = (node) => {
  let current = node;

  while (
    current &&
    (ts.isParenthesizedExpression(current) ||
      ts.isAsExpression(current) ||
      ts.isSatisfiesExpression(current) ||
      ts.isTypeAssertionExpression(current) ||
      ts.isNonNullExpression(current))
  ) {
    current = current.expression;
  }

  return current;
};

const isTemplateNode = (node) =>
  ts.isNoSubstitutionTemplateLiteral(node) ||
  ts.isTemplateExpression(node) ||
  ts.isStringLiteral(node) ||
  (ts.isTaggedTemplateExpression(node) &&
    ts.isIdentifier(node.tag) &&
    node.tag.text === 'gql');

const getOperations = (text) => {
  if (!/\b(query|mutation|subscription)\b/.test(text)) {
    return [];
  }

  try {
    return parse(text).definitions.filter(
      (definition) => definition.kind === 'OperationDefinition',
    );
  } catch {
    return [];
  }
};

const OPERATION_START = /^\s*(query|mutation|subscription)\b\s*(\w+\s*)?[({]/;

const isLiteralNode = (node) =>
  ts.isStringLiteral(node) ||
  ts.isNoSubstitutionTemplateLiteral(node) ||
  ts.isTemplateExpression(node);

// The literal's own text, without what it interpolates.
const getStaticText = (node) =>
  ts.isTemplateExpression(node)
    ? node.templateSpans.reduce(
        (text, span) => `${text}${span.literal.text}`,
        node.head.text,
      )
    : node.text;

const createExtractor = ({ roots = DEFAULT_ROOTS } = {}) => {
  const modules = new Map();

  const resolveModulePath = (fromFile, specifier) => {
    let base;

    if (specifier.startsWith('@dailydotdev/shared/')) {
      base = path.join(
        REPO_ROOT,
        'packages/shared',
        specifier.slice('@dailydotdev/shared/'.length),
      );
    } else if (specifier.startsWith('.')) {
      base = path.resolve(path.dirname(fromFile), specifier);
    } else {
      return undefined;
    }

    if (SOURCE_FILE.test(base) && fs.existsSync(base)) {
      return base;
    }

    return EXTENSIONS.map((extension) => `${base}${extension}`).find((file) =>
      fs.existsSync(file),
    );
  };

  const loadModule = (file) => {
    if (modules.has(file)) {
      return modules.get(file);
    }

    const source = fs.readFileSync(file, 'utf8');
    const sourceFile = ts.createSourceFile(
      file,
      source,
      ts.ScriptTarget.Latest,
      true,
      file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    );
    const mod = {
      file,
      source,
      sourceFile,
      declarations: new Map(),
      imports: new Map(),
      exports: new Map(),
      starExports: [],
      values: new Map(),
      gqlImported: false,
    };

    sourceFile.statements.forEach((statement) => {
      const isExported = statement.modifiers?.some(
        (modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword,
      );

      if (ts.isImportDeclaration(statement)) {
        const specifier = statement.moduleSpecifier.text;
        const clause = statement.importClause;

        if (!clause || clause.isTypeOnly) {
          return;
        }

        if (specifier === 'graphql-request') {
          const bindings = clause.namedBindings;
          if (bindings && ts.isNamedImports(bindings)) {
            mod.gqlImported = bindings.elements.some(
              (element) =>
                (element.propertyName ?? element.name).text === 'gql' &&
                element.name.text === 'gql',
            );
          }

          return;
        }

        const from = resolveModulePath(file, specifier);
        if (!from) {
          return;
        }

        if (clause.name) {
          mod.imports.set(clause.name.text, { from, name: 'default' });
        }

        const bindings = clause.namedBindings;
        if (bindings && ts.isNamedImports(bindings)) {
          bindings.elements.forEach((element) => {
            if (!element.isTypeOnly) {
              mod.imports.set(element.name.text, {
                from,
                name: (element.propertyName ?? element.name).text,
              });
            }
          });
        }

        return;
      }

      if (ts.isExportDeclaration(statement)) {
        if (statement.isTypeOnly) {
          return;
        }

        const from = statement.moduleSpecifier
          ? resolveModulePath(file, statement.moduleSpecifier.text)
          : undefined;

        if (!statement.exportClause) {
          if (from) {
            mod.starExports.push(from);
          }

          return;
        }

        if (ts.isNamedExports(statement.exportClause)) {
          statement.exportClause.elements.forEach((element) => {
            const local = (element.propertyName ?? element.name).text;
            mod.exports.set(
              element.name.text,
              from ? { from, name: local } : { local },
            );
          });
        }

        return;
      }

      if (ts.isVariableStatement(statement)) {
        statement.declarationList.declarations.forEach((declaration) => {
          if (ts.isIdentifier(declaration.name) && declaration.initializer) {
            mod.declarations.set(declaration.name.text, {
              kind: 'variable',
              node: declaration.initializer,
              isConst: isConstList(statement.declarationList),
            });

            if (isExported) {
              mod.exports.set(declaration.name.text, {
                local: declaration.name.text,
              });
            }
          }
        });

        return;
      }

      if (ts.isEnumDeclaration(statement)) {
        mod.declarations.set(statement.name.text, {
          kind: 'enum',
          node: statement,
        });

        if (isExported) {
          mod.exports.set(statement.name.text, { local: statement.name.text });
        }

        return;
      }

      if (ts.isFunctionDeclaration(statement) && statement.name) {
        mod.declarations.set(statement.name.text, {
          kind: 'function',
          node: statement,
        });

        if (isExported) {
          mod.exports.set(statement.name.text, { local: statement.name.text });
        }
      }
    });

    modules.set(file, mod);

    return mod;
  };

  const resolveExport = (file, name, seen = new Set()) => {
    const key = `${file}#${name}`;
    if (seen.has(key)) {
      fail(`circular export ${key}`);
    }
    seen.add(key);

    const mod = loadModule(file);
    const entry = mod.exports.get(name);

    if (entry?.from) {
      return resolveExport(entry.from, entry.name, seen);
    }

    if (entry?.local) {
      return resolveTopLevel(mod, entry.local);
    }

    const found = mod.starExports.find((from) =>
      loadModule(from).exports.has(name),
    );

    if (found) {
      return resolveExport(found, name, seen);
    }

    return fail(`missing export ${name} in ${file}`);
  };

  const evaluateEnum = (mod, node) => {
    const members = {};
    let next = 0;

    node.members.forEach((member) => {
      const name = member.name.text;

      if (member.initializer) {
        const value = evaluate(member.initializer, { mod, scope: new Map() });
        members[name] = value;
        next = typeof value === 'number' ? value + 1 : next;
      } else {
        members[name] = next;
        next += 1;
      }
    });

    return members;
  };

  const resolveTopLevel = (mod, name) => {
    if (mod.values.has(name)) {
      const cached = mod.values.get(name);

      if (cached.pending) {
        fail(`circular reference ${name}`);
      }

      if (cached.error) {
        throw cached.error;
      }

      return cached.value;
    }

    const declaration = mod.declarations.get(name);

    if (!declaration) {
      const imported = mod.imports.get(name);

      if (imported) {
        return resolveExport(imported.from, imported.name);
      }

      return fail(`unknown identifier ${name}`);
    }

    if (declaration.kind === 'variable' && !declaration.isConst) {
      return fail(`mutable binding ${name}`);
    }

    mod.values.set(name, { pending: true });

    try {
      let value;

      if (declaration.kind === 'enum') {
        value = evaluateEnum(mod, declaration.node);
      } else if (declaration.kind === 'function') {
        value = { closure: declaration.node, mod, scope: new Map() };
      } else {
        value = evaluate(declaration.node, { mod, scope: new Map() });
      }

      mod.values.set(name, { value });

      return value;
    } catch (error) {
      mod.values.set(name, { error });
      throw error;
    }
  };

  const bindPattern = (pattern, value, context, scope) => {
    if (ts.isIdentifier(pattern)) {
      scope.set(pattern.text, value);

      return;
    }

    if (ts.isObjectBindingPattern(pattern)) {
      pattern.elements.forEach((element) => {
        if (element.dotDotDotToken || !ts.isIdentifier(element.name)) {
          fail('unsupported binding');
        }

        const key = (element.propertyName ?? element.name).text;
        let elementValue =
          value && typeof value === 'object' ? value[key] : undefined;

        if (elementValue === undefined && element.initializer) {
          elementValue = evaluate(element.initializer, context);
        }

        scope.set(element.name.text, elementValue);
      });

      return;
    }

    fail('unsupported parameter');
  };

  const callClosure = (callee, args) => {
    const { closure, mod } = callee;
    const scope = new Map(callee.scope);
    const context = { mod, scope };

    closure.parameters.forEach((parameter, index) => {
      if (parameter.dotDotDotToken) {
        fail('rest parameter');
      }

      let value = args[index];

      if (value === undefined && parameter.initializer) {
        value = evaluate(parameter.initializer, context);
      }

      bindPattern(parameter.name, value, context, scope);
    });

    const { body } = closure;

    if (!body) {
      return fail('function without body');
    }

    if (!ts.isBlock(body)) {
      return evaluate(body, context);
    }

    for (const statement of body.statements) {
      if (ts.isReturnStatement(statement)) {
        return statement.expression
          ? evaluate(statement.expression, context)
          : undefined;
      }

      if (
        ts.isVariableStatement(statement) &&
        isConstList(statement.declarationList)
      ) {
        statement.declarationList.declarations.forEach((declaration) => {
          if (!declaration.initializer) {
            fail('declaration without initializer');
          }

          bindPattern(
            declaration.name,
            evaluate(declaration.initializer, context),
            context,
            scope,
          );
        });
      } else {
        fail('unsupported statement');
      }
    }

    return undefined;
  };

  const stringify = (value) => {
    if (
      value === null ||
      ['string', 'number', 'boolean', 'undefined'].includes(typeof value)
    ) {
      return `${value}`;
    }

    if (Array.isArray(value)) {
      return value
        .map((item) => (item == null ? '' : stringify(item)))
        .join(',');
    }

    return fail('cannot stringify value');
  };

  const evaluateTemplate = (template, context) => {
    if (ts.isNoSubstitutionTemplateLiteral(template)) {
      return template.text;
    }

    return template.templateSpans.reduce(
      (text, span) =>
        `${text}${stringify(evaluate(span.expression, context))}${span.literal.text}`,
      template.head.text,
    );
  };

  const evaluate = (rawNode, context) => {
    const node = unwrap(rawNode);

    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      return node.text;
    }

    if (ts.isNumericLiteral(node)) {
      return Number(node.text);
    }

    switch (node.kind) {
      case ts.SyntaxKind.TrueKeyword:
        return true;
      case ts.SyntaxKind.FalseKeyword:
        return false;
      case ts.SyntaxKind.NullKeyword:
        return null;
      default:
        break;
    }

    if (ts.isTemplateExpression(node)) {
      return evaluateTemplate(node, context);
    }

    if (ts.isTaggedTemplateExpression(node)) {
      if (
        !ts.isIdentifier(node.tag) ||
        node.tag.text !== 'gql' ||
        !context.mod.gqlImported
      ) {
        return fail('unsupported tag');
      }

      return evaluateTemplate(node.template, context);
    }

    if (ts.isIdentifier(node)) {
      if (node.text === 'undefined') {
        return undefined;
      }

      if (context.scope.has(node.text)) {
        return context.scope.get(node.text);
      }

      return resolveTopLevel(context.mod, node.text);
    }

    if (ts.isPropertyAccessExpression(node)) {
      const target = evaluate(node.expression, context);
      const key = node.name.text;

      if (Array.isArray(target) && key === 'length') {
        return target.length;
      }

      if (
        target &&
        typeof target === 'object' &&
        !Array.isArray(target) &&
        !target.closure &&
        Object.prototype.hasOwnProperty.call(target, key)
      ) {
        return target[key];
      }

      return fail(`unsupported property ${key}`);
    }

    if (ts.isElementAccessExpression(node)) {
      const target = evaluate(node.expression, context);
      const key = evaluate(node.argumentExpression, context);

      if (
        target &&
        typeof target === 'object' &&
        !target.closure &&
        Object.prototype.hasOwnProperty.call(target, key)
      ) {
        return target[key];
      }

      return fail('unsupported element access');
    }

    if (ts.isArrayLiteralExpression(node)) {
      return node.elements.flatMap((element) => {
        if (ts.isSpreadElement(element)) {
          const spread = evaluate(element.expression, context);

          return Array.isArray(spread) ? spread : fail('unsupported spread');
        }

        return [evaluate(element, context)];
      });
    }

    if (ts.isObjectLiteralExpression(node)) {
      return node.properties.reduce((object, property) => {
        if (
          ts.isPropertyAssignment(property) &&
          (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))
        ) {
          return {
            ...object,
            [property.name.text]: evaluate(property.initializer, context),
          };
        }

        if (ts.isShorthandPropertyAssignment(property)) {
          return {
            ...object,
            [property.name.text]: evaluate(property.name, context),
          };
        }

        return fail('unsupported object property');
      }, {});
    }

    if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) {
      return { closure: node, mod: context.mod, scope: context.scope };
    }

    if (ts.isCallExpression(node)) {
      const args = node.arguments.map((argument) =>
        evaluate(argument, context),
      );

      if (
        ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === 'join'
      ) {
        const target = evaluate(node.expression.expression, context);

        if (Array.isArray(target)) {
          return target.join(args[0] ?? ',');
        }
      }

      const callee = evaluate(node.expression, context);

      if (callee?.closure) {
        return callClosure(callee, args);
      }

      return fail('unsupported call');
    }

    if (ts.isConditionalExpression(node)) {
      return evaluate(node.condition, context)
        ? evaluate(node.whenTrue, context)
        : evaluate(node.whenFalse, context);
    }

    if (ts.isPrefixUnaryExpression(node)) {
      const operand = evaluate(node.operand, context);

      if (node.operator === ts.SyntaxKind.ExclamationToken) {
        return !operand;
      }

      if (node.operator === ts.SyntaxKind.MinusToken) {
        return -operand;
      }

      return fail('unsupported unary operator');
    }

    if (ts.isBinaryExpression(node)) {
      const operator = node.operatorToken.kind;
      const left = evaluate(node.left, context);

      switch (operator) {
        case ts.SyntaxKind.AmpersandAmpersandToken:
          return left && evaluate(node.right, context);
        case ts.SyntaxKind.BarBarToken:
          return left || evaluate(node.right, context);
        case ts.SyntaxKind.QuestionQuestionToken:
          return left ?? evaluate(node.right, context);
        default:
          break;
      }

      const right = evaluate(node.right, context);

      switch (operator) {
        case ts.SyntaxKind.PlusToken:
          if (typeof left === 'string' || typeof right === 'string') {
            return `${stringify(left)}${stringify(right)}`;
          }

          return left + right;
        case ts.SyntaxKind.EqualsEqualsEqualsToken:
          return left === right;
        case ts.SyntaxKind.ExclamationEqualsEqualsToken:
          return left !== right;
        default:
          return fail('unsupported binary operator');
      }
    }

    return fail(`unsupported ${ts.SyntaxKind[node.kind]}`);
  };

  // Collects the outermost string-producing literal of every top-level const,
  // the only places a document can be replaced without changing the code
  // around it.
  const collectCandidates = (mod) =>
    [...mod.declarations.entries()]
      .filter(
        ([, declaration]) =>
          declaration.kind === 'variable' &&
          declaration.isConst &&
          isTemplateNode(unwrap(declaration.node)),
      )
      .map(([name, declaration]) => ({ name, node: unwrap(declaration.node) }));

  // Fragments built by calling a helper, like
  // `getFeedPostFragment('contentHtml')`, stay in the bundle even when no
  // document uses them any more, since a minifier cannot tell the call is
  // pure. The evaluator only succeeds on pure template building, so those
  // calls can carry the annotation.
  // `gql` from graphql-request only concatenates its template, but as a
  // tagged template it is a call a minifier keeps even when unused, along with
  // every fragment it interpolates. A plain template literal builds the same
  // string and can be dropped.
  const collectGqlTags = (mod) => {
    if (!mod.gqlImported) {
      return [];
    }

    const tags = [];
    const visit = (node) => {
      if (
        ts.isTaggedTemplateExpression(node) &&
        ts.isIdentifier(node.tag) &&
        node.tag.text === 'gql'
      ) {
        const start = node.tag.getStart();
        const end = node.template.getStart();

        tags.push({
          start,
          end,
          original: mod.source.slice(start, end),
          replacement: '',
        });
      }

      ts.forEachChild(node, visit);
    };

    visit(mod.sourceFile);

    return tags;
  };

  const collectPureCalls = (mod) =>
    [...mod.declarations.entries()]
      .filter(
        ([, declaration]) =>
          declaration.kind === 'variable' &&
          declaration.isConst &&
          ts.isCallExpression(unwrap(declaration.node)),
      )
      .flatMap(([name, declaration]) => {
        try {
          const value = resolveTopLevel(mod, name);

          if (typeof value !== 'string' || !/\bfragment \w+ on\b/.test(value)) {
            return [];
          }
        } catch (error) {
          if (error instanceof Unresolvable) {
            return [];
          }

          throw error;
        }

        const node = unwrap(declaration.node);
        const original = node.getText();

        return [
          {
            start: node.getStart(),
            end: node.getEnd(),
            original,
            replacement: `/*#__PURE__*/ ${original}`,
          },
        ];
      });

  const extract = () => {
    const files = roots.flatMap((root) => listFiles(root));
    const documents = new Map();
    const candidates = [];
    const unresolved = [];
    const skipped = [];
    const seen = new Map();
    const markSeen = (file, node) => {
      seen.set(file, [
        ...(seen.get(file) ?? []),
        { start: node.getStart(), end: node.getEnd() },
      ]);
    };
    const replacements = new Map();
    const addReplacement = (file, replacement) => {
      replacements.set(file, [...(replacements.get(file) ?? []), replacement]);
    };

    const gqlModules = [];

    files.forEach((file) => {
      const mod = loadModule(file);

      if (!/\b(query|mutation|fragment)\b/.test(mod.source)) {
        return;
      }

      gqlModules.push(mod);

      collectPureCalls(mod).forEach((replacement) =>
        addReplacement(file, replacement),
      );

      collectCandidates(mod).forEach(({ name, node }) => {
        if (!/\b(query|mutation|subscription)\s+\w+/.test(node.getText())) {
          return;
        }

        markSeen(file, node);

        let text;

        try {
          text = resolveTopLevel(mod, name);
        } catch (error) {
          if (!(error instanceof Unresolvable)) {
            throw error;
          }

          unresolved.push({
            file: path.relative(REPO_ROOT, file),
            name,
            reason: error.message,
          });

          return;
        }

        if (typeof text !== 'string') {
          return;
        }

        const operations = getOperations(text);

        if (!operations.length) {
          return;
        }

        candidates.push({
          file,
          name,
          line: getLine(mod, node),
          start: node.getStart(),
          end: node.getEnd(),
          original: node.getText(),
          text,
          operations,
        });
      });
    });

    const referenceIds = new Map();

    candidates.forEach((candidate) => {
      const { operations, text } = candidate;
      const [operation] = operations;
      // A document other code embeds in a bigger string has to keep its text.
      const isEmbedded = candidates.some(
        (other) => other !== candidate && other.text.includes(text),
      );
      const reason =
        (operations.length > 1 && 'several operations') ||
        (operation.operation === 'subscription' && SUBSCRIPTION) ||
        (!operation.name && 'anonymous operation') ||
        (isEmbedded && 'embedded in another document');

      if (reason) {
        skipped.push({
          file: path.relative(REPO_ROOT, candidate.file),
          line: candidate.line,
          name: candidate.name,
          reason,
        });

        return;
      }

      const hash = hashDocument(text);
      const document = {
        hash,
        type: operation.operation,
        name: operation.name.value,
        text,
      };

      if (uploadsFiles(operation)) {
        documents.set(hash, { ...document, keepsText: true });

        return;
      }

      const referenceId = toReferenceId(hash);
      const collision = referenceIds.get(referenceId);

      if (collision && collision !== hash) {
        throw new Error(
          `Persisted document id ${referenceId} is shared by two documents`,
        );
      }

      referenceIds.set(referenceId, hash);
      documents.set(hash, document);
      addReplacement(candidate.file, {
        binding: candidate.name,
        hash,
        start: candidate.start,
        end: candidate.end,
        original: candidate.original,
        replacement: JSON.stringify(`${REFERENCE_PREFIX}${referenceId}`),
      });
    });

    gqlModules.forEach((mod) => {
      const existing = replacements.get(mod.file) ?? [];

      collectGqlTags(mod)
        .filter(
          (tag) =>
            !existing.some(
              ({ start, end }) => tag.start >= start && tag.end <= end,
            ),
        )
        .forEach((tag) => addReplacement(mod.file, tag));
    });

    // Operations written anywhere else (inside a function, inline in a call,
    // without a name) are invisible to the replacement above.
    files.forEach((file) => {
      const mod = loadModule(file);

      if (!/\b(query|mutation|subscription)\b/.test(mod.source)) {
        return;
      }

      const ranges = seen.get(file) ?? [];
      const visit = (node) => {
        if (
          ranges.some(
            ({ start, end }) =>
              node.getStart() >= start && node.getEnd() <= end,
          )
        ) {
          return;
        }

        if (isLiteralNode(node)) {
          const text = getStaticText(node);
          const [operation] = getOperations(text);

          if (operation || OPERATION_START.test(text)) {
            skipped.push({
              file: path.relative(REPO_ROOT, file),
              line: getLine(mod, node),
              name: operation?.name?.value ?? '',
              reason:
                operation?.operation === 'subscription'
                  ? SUBSCRIPTION
                  : 'not a top-level const',
            });
          }

          return;
        }

        ts.forEachChild(node, visit);
      };

      visit(mod.sourceFile);
    });

    return { documents, replacements, unresolved, skipped };
  };

  return { extract };
};

// Swaps each persistable document in `source` for its reference (and marks
// fragment helper calls pure), but only where the file still reads exactly as
// it did when it was extracted.
const applyReplacements = (source, fileReplacements = []) =>
  [...fileReplacements]
    .sort((a, b) => b.start - a.start)
    .reduce((output, { start, end, original, replacement }) => {
      if (output.slice(start, end) !== original) {
        return output;
      }

      return `${output.slice(0, start)}${replacement}${output.slice(end)}`;
    }, source);

const toManifest = (documents) =>
  Object.fromEntries(
    [...documents.values()]
      .sort(
        (a, b) => a.name.localeCompare(b.name) || a.hash.localeCompare(b.hash),
      )
      .map(({ hash, text }) => [hash, text]),
  );

// The text behind every reference, as a file the client only fetches when the
// API does not know one (see `src/graphql/persistedQueries.ts`).
const writeReferenceTexts = (outputPath) => {
  const { documents } = createExtractor().extract();
  const references = new Map(
    [...documents].filter(([, { keepsText }]) => !keepsText),
  );
  const content = JSON.stringify(
    Object.fromEntries(
      Object.entries(toManifest(references)).map(([hash, text]) => [
        toReferenceId(hash),
        text,
      ]),
    ),
  );
  const current = fs.existsSync(outputPath)
    ? fs.readFileSync(outputPath, 'utf8')
    : null;

  if (current !== content) {
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, content);
  }

  return { version: hashDocument(content).slice(0, 8) };
};

module.exports = {
  SUBSCRIPTION,
  REFERENCE_PREFIX,
  REFERENCE_ID_LENGTH,
  applyReplacements,
  createExtractor,
  hashDocument,
  toManifest,
  writeReferenceTexts,
};

if (require.main === module) {
  const outIndex = process.argv.indexOf('--out');
  const { documents, unresolved, skipped } = createExtractor().extract();
  const manifest = JSON.stringify(toManifest(documents), null, 2);

  if (outIndex > -1) {
    fs.writeFileSync(process.argv[outIndex + 1], `${manifest}\n`);
  } else {
    process.stdout.write(`${manifest}\n`);
  }

  process.stderr.write(
    `${documents.size} persisted documents, ${unresolved.length} unresolved, ${skipped.length} skipped\n`,
  );

  if (process.argv.includes('--verbose')) {
    unresolved.forEach(({ file, name, reason }) => {
      process.stderr.write(`  ${file} ${name}: ${reason}\n`);
    });
    skipped.forEach(({ file, line, name, reason }) => {
      process.stderr.write(`  ${file}:${line} ${name}: ${reason}\n`);
    });
  }
}
