/* eslint-disable @typescript-eslint/no-var-requires */
// Webpack tree-shakes exports per app, not per chunk: a module _app reads one
// constant of ships whole on every page, with everything any page uses of it.
// This loader turns a module of plain declarations into re-exports of one
// module per declaration (`image.ts?part=cloudinaryLogo`). Shared is marked
// side-effect free, so webpack links importers straight to the parts and each
// chunk carries only the declarations its pages use.
const path = require('path');
const ts = require('typescript');

const PART_QUERY = /[?&]part=([^&]+)/;

const hasModifier = (node, kind) =>
  node.modifiers?.some((modifier) => modifier.kind === kind) ?? false;

const bindingNames = (name) =>
  ts.isIdentifier(name)
    ? [name.text]
    : name.elements.flatMap((element) =>
        ts.isOmittedExpression(element) ? [] : bindingNames(element.name),
      );

// Every identifier that may refer to a top-level name. Names used only as
// types or shadowed locally are included too: importing one too many is
// harmless, webpack drops it.
const referencedNames = (node) => {
  const names = new Set();
  const visit = (child) => {
    if (ts.isPropertyAccessExpression(child)) {
      visit(child.expression);
      return;
    }
    if (ts.isPropertyAssignment(child) && ts.isIdentifier(child.name)) {
      visit(child.initializer);
      return;
    }
    if (ts.isIdentifier(child)) {
      names.add(child.text);
    }
    ts.forEachChild(child, visit);
  };
  visit(node);
  return names;
};

const isTypeOnly = (statement) =>
  ts.isInterfaceDeclaration(statement) ||
  ts.isTypeAliasDeclaration(statement) ||
  hasModifier(statement, ts.SyntaxKind.DeclareKeyword) ||
  // Overload signatures.
  (ts.isFunctionDeclaration(statement) && !statement.body) ||
  (ts.isImportDeclaration(statement) && statement.importClause?.isTypeOnly) ||
  (ts.isExportDeclaration(statement) && statement.isTypeOnly);

// `Object.freeze(settings)` or `helper.label = 'x'`: only matters to code that
// uses the declaration, so it can live with it.
const patchedName = (statement) => {
  if (!ts.isExpressionStatement(statement)) {
    return undefined;
  }
  const { expression } = statement;
  if (
    ts.isCallExpression(expression) &&
    expression.expression.getText() === 'Object.freeze' &&
    ts.isIdentifier(expression.arguments[0])
  ) {
    return expression.arguments[0].text;
  }
  if (
    ts.isBinaryExpression(expression) &&
    expression.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
    ts.isPropertyAccessExpression(expression.left) &&
    ts.isIdentifier(expression.left.expression)
  ) {
    return expression.left.expression.text;
  }
  return undefined;
};

const readImports = (statement, imports) => {
  const { importClause, moduleSpecifier } = statement;
  if (!importClause) {
    return false;
  }
  const from = JSON.stringify(moduleSpecifier.text);
  if (importClause.name) {
    const { text } = importClause.name;
    imports.set(text, `import ${text} from ${from};`);
  }
  const { namedBindings } = importClause;
  if (namedBindings && ts.isNamespaceImport(namedBindings)) {
    const { text } = namedBindings.name;
    imports.set(text, `import * as ${text} from ${from};`);
  } else if (namedBindings) {
    namedBindings.elements
      .filter((element) => !element.isTypeOnly)
      .forEach((element) => {
        imports.set(
          element.name.text,
          `import { ${element.getText()} } from ${from};`,
        );
      });
  }
  return true;
};

// Declarations that must stay in one module: those that depend on each other
// in a cycle, those that touch the same reassignable variable, and private
// helpers with their only user.
const groupDeclarations = (declarations, aliased) => {
  const owner = new Map();
  declarations.forEach((declaration, index) =>
    declaration.names.forEach((name) => owner.set(name, index)),
  );
  const group = declarations.map((_, index) => index);
  const merge = (from, to) => {
    const [source, target] = [group[from], group[to]];
    group.forEach((value, index) => {
      if (value === source) {
        group[index] = target;
      }
    });
  };
  const dependencies = declarations.map(({ references }, index) =>
    [...references]
      .map((name) => owner.get(name))
      .filter((other) => other !== undefined && other !== index),
  );

  dependencies.forEach((others, index) =>
    others
      .filter((other) => declarations[other].isMutable)
      .forEach((other) => merge(other, index)),
  );
  declarations.forEach((declaration, index) => {
    const users = dependencies.flatMap((others, user) =>
      others.includes(index) ? [user] : [],
    );
    if (
      !declaration.isExported &&
      !declaration.names.some((name) => aliased.has(name)) &&
      users.length === 1
    ) {
      merge(index, users[0]);
    }
  });

  const reaches = (start) => {
    const seen = new Set();
    const queue = [group[start]];
    while (queue.length) {
      const current = queue.pop();
      dependencies.forEach((others, index) => {
        if (group[index] !== current) {
          return;
        }
        others.forEach((other) => {
          if (group[other] !== current && !seen.has(group[other])) {
            seen.add(group[other]);
            queue.push(group[other]);
          }
        });
      });
    }
    return seen;
  };
  let hasMerged = true;
  while (hasMerged) {
    hasMerged = false;
    for (let index = 0; index < declarations.length && !hasMerged; index += 1) {
      const cycle = [...reaches(index)].find(
        (other) => other !== group[index] && reaches(other).has(group[index]),
      );
      if (cycle !== undefined) {
        merge(cycle, index);
        hasMerged = true;
      }
    }
  }

  const parts = new Map();
  declarations.forEach((declaration, index) => {
    const part = parts.get(group[index]) ?? [];
    part.push(declaration);
    parts.set(group[index], part);
  });
  return [...parts.values()];
};

const readModule = (source, resourcePath) => {
  const file = ts.createSourceFile(
    resourcePath,
    source,
    ts.ScriptTarget.Latest,
    true,
    resourcePath.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const imports = new Map();
  const reExports = [];
  // Exported name to the local name it stands for.
  const aliases = new Map();
  const declarations = [];

  const isSplittable = file.statements.every((statement) => {
    if (isTypeOnly(statement)) {
      return true;
    }
    if (ts.isImportDeclaration(statement)) {
      return readImports(statement, imports);
    }
    if (ts.isExportDeclaration(statement)) {
      if (statement.moduleSpecifier) {
        reExports.push(statement.getText());
      } else {
        statement.exportClause.elements
          .filter((element) => !element.isTypeOnly)
          .forEach(({ name, propertyName }) =>
            aliases.set(name.text, (propertyName ?? name).text),
          );
      }
      return true;
    }
    if (ts.isExportAssignment(statement)) {
      aliases.set('default', statement.expression.getText());
      return ts.isIdentifier(statement.expression);
    }
    const patched = declarations.find(({ names }) =>
      names.includes(patchedName(statement)),
    );
    if (patched) {
      patched.text += `\n${statement.getText()}`;
      referencedNames(statement).forEach((name) =>
        patched.references.add(name),
      );
      return true;
    }
    const isVariable = ts.isVariableStatement(statement);
    if (
      (!isVariable &&
        !ts.isEnumDeclaration(statement) &&
        !ts.isFunctionDeclaration(statement) &&
        !ts.isClassDeclaration(statement)) ||
      hasModifier(statement, ts.SyntaxKind.DefaultKeyword)
    ) {
      return false;
    }
    declarations.push({
      names: isVariable
        ? statement.declarationList.declarations.flatMap(({ name }) =>
            bindingNames(name),
          )
        : [statement.name.text],
      isExported: hasModifier(statement, ts.SyntaxKind.ExportKeyword),
      isMutable:
        // eslint-disable-next-line no-bitwise
        isVariable && !(statement.declarationList.flags & ts.NodeFlags.Const),
      references: referencedNames(statement),
      text: statement.getText(),
    });
    return true;
  });

  if (!isSplittable) {
    return undefined;
  }
  const used = new Set([
    ...aliases.values(),
    ...declarations.flatMap(({ names, references }) =>
      [...references].filter((name) => !names.includes(name)),
    ),
  ]);
  if (
    declarations.some(
      ({ names, isExported }) =>
        !isExported && !names.some((name) => used.has(name)),
    )
  ) {
    // Declared for its side effect alone; a part nothing imports never runs.
    return undefined;
  }
  const declared = declarations.flatMap(({ names }) => names);
  const locals = [...aliases.values()];
  if (locals.some((name) => !declared.includes(name) && !imports.has(name))) {
    // Not a value this module knows, so probably a type.
    return undefined;
  }

  return { imports, reExports, aliases, declarations };
};

const splitExports = (source, resourcePath, part) => {
  const read = readModule(source, resourcePath);
  if (!read) {
    if (part) {
      throw new Error(`${resourcePath} cannot be split`);
    }
    return undefined;
  }

  const { imports, reExports, aliases, declarations } = read;
  const aliased = new Set(aliases.values());
  const parts = groupDeclarations(declarations, aliased);
  if (!part && parts.length < 2) {
    return undefined;
  }

  const keyOf = (declared) => declared[0].names[0];
  const requestFor = (declared) =>
    JSON.stringify(`./${path.basename(resourcePath)}?part=${keyOf(declared)}`);

  if (!part) {
    return [
      ...reExports,
      ...parts.flatMap((declared) => {
        const names = declared
          .filter(({ isExported }) => isExported)
          .flatMap(({ names: exported }) => exported);
        const own = new Set(declared.flatMap(({ names: all }) => all));
        aliases.forEach((local, name) => {
          if (own.has(local)) {
            names.push(name === local ? name : `${local} as ${name}`);
          }
        });
        return names.length
          ? [`export { ${names.join(', ')} } from ${requestFor(declared)};`]
          : [];
      }),
      ...[...aliases].flatMap(([name, local]) =>
        imports.has(local)
          ? [imports.get(local), `export { ${local} as ${name} };`]
          : [],
      ),
    ].join('\n');
  }

  const own = parts.find((declared) => keyOf(declared) === part);
  if (!own) {
    throw new Error(`${resourcePath} has no part ${part}`);
  }
  const ownNames = new Set(own.flatMap(({ names }) => names));
  const references = new Set(own.flatMap((item) => [...item.references]));
  const siblings = parts.flatMap((declared) => {
    const used = declared
      .flatMap(({ names }) => names)
      .filter((name) => references.has(name) && !ownNames.has(name));
    return used.length
      ? [`import { ${used.join(', ')} } from ${requestFor(declared)};`]
      : [];
  });

  return [
    ...[...imports].flatMap(([name, text]) =>
      references.has(name) && !ownNames.has(name) ? [text] : [],
    ),
    ...siblings,
    ...own.map(({ isExported, text }) =>
      isExported ? text : `export ${text}`,
    ),
  ].join('\n');
};

module.exports = function splitExportsLoader(source) {
  const [, part] = PART_QUERY.exec(this.resourceQuery) ?? [];

  return splitExports(source, this.resourcePath, part) ?? source;
};
module.exports.splitExports = splitExports;
