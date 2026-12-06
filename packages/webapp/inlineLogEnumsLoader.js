/* eslint-disable @typescript-eslint/no-var-requires */
// Replaces `LogEvent.Click` style references to the string enums in
// shared/src/lib/log.ts with their string values at build time, so each chunk
// carries only the event names it uses instead of every name shipping in _app.
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const logPath = path.resolve(__dirname, '../shared/src/lib/log.ts');
const logSpecifier = '@dailydotdev/shared/src/lib/log';

let cached;

const readEnums = () => {
  const { mtimeMs } = fs.statSync(logPath);
  if (cached?.mtimeMs === mtimeMs) {
    return cached.enums;
  }

  const file = ts.createSourceFile(
    logPath,
    fs.readFileSync(logPath, 'utf8'),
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

  cached = { mtimeMs, enums };
  return enums;
};

const importsLog = (specifier, resourcePath) =>
  specifier === logSpecifier ||
  (specifier.startsWith('.') &&
    `${path.resolve(path.dirname(resourcePath), specifier)}.ts` === logPath);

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

module.exports = function inlineLogEnumsLoader(source) {
  const { resourcePath } = this;
  const isLog = resourcePath === logPath;
  if (!isLog && !/\/log['"]/.test(source)) {
    return source;
  }

  this.addDependency(logPath);
  const enums = readEnums();
  const file = ts.createSourceFile(
    resourcePath,
    source,
    ts.ScriptTarget.Latest,
    true,
    resourcePath.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );

  // Local binding name to the enum it refers to.
  const bindings = new Map();
  if (isLog) {
    enums.forEach((_, name) => bindings.set(name, name));
  }
  file.statements.forEach((statement) => {
    if (
      !ts.isImportDeclaration(statement) ||
      statement.importClause?.isTypeOnly ||
      !importsLog(statement.moduleSpecifier.text, resourcePath)
    ) {
      return;
    }
    const named = statement.importClause?.namedBindings;
    if (!named || !ts.isNamedImports(named)) {
      return;
    }
    named.elements.forEach((element) => {
      const imported = (element.propertyName ?? element.name).text;
      if (!element.isTypeOnly && enums.has(imported)) {
        bindings.set(element.name.text, imported);
      }
    });
  });

  if (!bindings.size) {
    return source;
  }

  // A local declaration with the same name could shadow the import somewhere,
  // so leave those bindings alone rather than tracking scopes.
  declaredNames(file).forEach((name) => {
    if (!isLog || !enums.has(name)) {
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
      const value = enums
        .get(bindings.get(node.expression.text))
        .get(node.name.text);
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
