/* eslint-disable @typescript-eslint/no-var-requires */
// Replaces `LogEvent.Click` style references to the string enums in the shared
// modules below with their string values at build time, so each chunk carries
// only the names it uses instead of every name shipping in _app.
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const sharedPath = path.resolve(__dirname, '../shared');
const enumModules = [
  'src/lib/log',
  'src/lib/query',
  'src/graphql/actions',
  'src/components/modals/common/types',
].map((name) => path.join(sharedPath, name));
const mentionsEnumModule = new RegExp(
  `/(${enumModules
    .map((module) => module.split(path.sep).slice(-1))
    .join('|')})['"]`,
);

const cached = new Map();

const readEnums = (enumModule) => {
  const enumPath = `${enumModule}.ts`;
  const { mtimeMs } = fs.statSync(enumPath);
  if (cached.get(enumPath)?.mtimeMs === mtimeMs) {
    return cached.get(enumPath).enums;
  }

  const file = ts.createSourceFile(
    enumPath,
    fs.readFileSync(enumPath, 'utf8'),
    ts.ScriptTarget.Latest,
  );
  const enums = new Map();
  file.statements.forEach((statement) => {
    if (
      !ts.isEnumDeclaration(statement) ||
      !statement.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    ) {
      return;
    }

    const members = new Map();
    const allStrings = statement.members.every((member) => {
      if (!member.initializer || !ts.isStringLiteral(member.initializer)) {
        return false;
      }
      members.set(member.name.getText(file), member.initializer.text);
      return true;
    });
    if (allStrings) {
      enums.set(statement.name.text, members);
    }
  });

  cached.set(enumPath, { mtimeMs, enums });
  return enums;
};

const findEnumModule = (specifier, resourcePath) => {
  const target = specifier.startsWith('.')
    ? path.resolve(path.dirname(resourcePath), specifier)
    : specifier.replace(/^@dailydotdev\/shared/, sharedPath);
  return enumModules.find((enumModule) => enumModule === target);
};

const declaredNames = (file) => {
  const names = new Set();
  const visit = (node) => {
    if (
      (ts.isVariableDeclaration(node) ||
        ts.isParameter(node) ||
        ts.isBindingElement(node) ||
        ts.isFunctionDeclaration(node) ||
        ts.isClassDeclaration(node)) &&
      node.name &&
      ts.isIdentifier(node.name)
    ) {
      names.add(node.name.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return names;
};

module.exports = function inlineEnumsLoader(source) {
  const { resourcePath } = this;
  const ownModule = enumModules.find(
    (enumModule) => `${enumModule}.ts` === resourcePath,
  );
  if (!ownModule && !mentionsEnumModule.test(source)) {
    return source;
  }

  const file = ts.createSourceFile(
    resourcePath,
    source,
    ts.ScriptTarget.Latest,
    true,
    resourcePath.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );

  // Local binding name to the members of the enum it refers to.
  const bindings = new Map();
  const ownEnums = ownModule ? readEnums(ownModule) : new Map();
  ownEnums.forEach((members, name) => bindings.set(name, members));
  file.statements.forEach((statement) => {
    if (
      !ts.isImportDeclaration(statement) ||
      statement.importClause?.isTypeOnly
    ) {
      return;
    }
    const enumModule = findEnumModule(
      statement.moduleSpecifier.text,
      resourcePath,
    );
    if (!enumModule) {
      return;
    }
    const named = statement.importClause?.namedBindings;
    if (!named || !ts.isNamedImports(named)) {
      return;
    }
    this.addDependency(`${enumModule}.ts`);
    const enums = readEnums(enumModule);
    named.elements.forEach((element) => {
      const imported = (element.propertyName ?? element.name).text;
      if (!element.isTypeOnly && enums.has(imported)) {
        bindings.set(element.name.text, enums.get(imported));
      }
    });
  });

  if (!bindings.size) {
    return source;
  }

  // A local declaration with the same name could shadow the import somewhere,
  // so leave those bindings alone rather than tracking scopes.
  declaredNames(file).forEach((name) => {
    if (!ownEnums.has(name)) {
      bindings.delete(name);
    }
  });

  const replacements = [];
  const visit = (node) => {
    if (
      ts.isPropertyAccessExpression(node) &&
      ts.isIdentifier(node.expression) &&
      ts.isIdentifier(node.name) &&
      bindings.has(node.expression.text)
    ) {
      const value = bindings.get(node.expression.text).get(node.name.text);
      if (value !== undefined) {
        replacements.push([node.getStart(file), node.end, value]);
        return;
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);

  return replacements.reduceRight(
    (code, [start, end, value]) =>
      `${code.slice(0, start)}${JSON.stringify(value)}${code.slice(end)}`,
    source,
  );
};
