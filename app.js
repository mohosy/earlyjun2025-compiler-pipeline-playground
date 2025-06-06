const sourceInput = document.getElementById("sourceInput");
const analyzeBtn = document.getElementById("analyzeBtn");
const exampleBtn = document.getElementById("exampleBtn");
const clearBtn = document.getElementById("clearBtn");

const tokensView = document.getElementById("tokensView");
const astView = document.getElementById("astView");
const optAstView = document.getElementById("optAstView");
const evalView = document.getElementById("evalView");

function tokenize(input) {
  const tokens = [];
  let i = 0;

  while (i < input.length) {
    const c = input[i];

    if (/\s/.test(c)) {
      i += 1;
      continue;
    }

    if (/\d/.test(c)) {
      let start = i;
      while (i < input.length && /\d/.test(input[i])) {
        i += 1;
      }
      if (input[i] === ".") {
        i += 1;
        while (i < input.length && /\d/.test(input[i])) {
          i += 1;
        }
      }
      const raw = input.slice(start, i);
      tokens.push({ type: "NUMBER", value: Number(raw) });
      continue;
    }

    if ("+-*/()".includes(c)) {
      const map = {
        "+": "PLUS",
        "-": "MINUS",
        "*": "STAR",
        "/": "SLASH",
        "(": "LPAREN",
        ")": "RPAREN"
      };
      tokens.push({ type: map[c], value: c });
      i += 1;
      continue;
    }

    throw new Error(`Unexpected character '${c}' at position ${i}`);
  }

  tokens.push({ type: "EOF", value: null });
  return tokens;
}

function parser(tokens) {
  let current = 0;

  function peek() {
    return tokens[current];
  }

  function match(...types) {
    if (types.includes(peek().type)) {
      current += 1;
      return true;
    }
    return false;
  }

  function consume(type, message) {
    if (peek().type === type) {
      return tokens[current++];
    }
    throw new Error(message);
  }

  function parseExpression() {
    return parseTerm();
  }

  function parseTerm() {
    let expr = parseFactor();

    while (match("PLUS", "MINUS")) {
      const op = tokens[current - 1].value;
      const right = parseFactor();
      expr = {
        type: "BinaryExpr",
        op,
        left: expr,
        right
      };
    }

    return expr;
  }

  function parseFactor() {
    let expr = parseUnary();

    while (match("STAR", "SLASH")) {
      const op = tokens[current - 1].value;
      const right = parseUnary();
      expr = {
        type: "BinaryExpr",
        op,
        left: expr,
        right
      };
    }

    return expr;
  }

  function parseUnary() {
    if (match("MINUS")) {
      return {
        type: "UnaryExpr",
        op: "-",
        argument: parseUnary()
      };
    }

    return parsePrimary();
  }

  function parsePrimary() {
    if (match("NUMBER")) {
      return {
        type: "NumberLiteral",
        value: tokens[current - 1].value
      };
    }

    if (match("LPAREN")) {
      const expr = parseExpression();
      consume("RPAREN", "Expected ')' after expression");
      return expr;
    }

    throw new Error(`Unexpected token ${peek().type}`);
  }

  const ast = parseExpression();
  consume("EOF", "Expected end of input");
  return ast;
}

function evaluate(node) {
  switch (node.type) {
    case "NumberLiteral":
      return node.value;
    case "UnaryExpr":
      return -evaluate(node.argument);
    case "BinaryExpr": {
      const left = evaluate(node.left);
      const right = evaluate(node.right);
      if (node.op === "+") return left + right;
      if (node.op === "-") return left - right;
      if (node.op === "*") return left * right;
      if (node.op === "/") return left / right;
      throw new Error(`Unknown operator ${node.op}`);
    }
    default:
      throw new Error(`Unknown node type ${node.type}`);
  }
}

function optimize(node) {
  if (node.type === "NumberLiteral") {
    return node;
  }

  if (node.type === "UnaryExpr") {
    const arg = optimize(node.argument);
    if (arg.type === "NumberLiteral") {
      return { type: "NumberLiteral", value: -arg.value };
    }
    return { ...node, argument: arg };
  }

  if (node.type === "BinaryExpr") {
    const left = optimize(node.left);
    const right = optimize(node.right);

    if (left.type === "NumberLiteral" && right.type === "NumberLiteral") {
      const folded = evaluate({ ...node, left, right });
      return { type: "NumberLiteral", value: Number(folded.toFixed(8)) };
    }

    if (node.op === "+" && right.type === "NumberLiteral" && right.value === 0) {
      return left;
    }
    if (node.op === "+" && left.type === "NumberLiteral" && left.value === 0) {
      return right;
    }
    if (node.op === "*" && right.type === "NumberLiteral" && right.value === 1) {
      return left;
    }
    if (node.op === "*" && left.type === "NumberLiteral" && left.value === 1) {
      return right;
    }
    if (node.op === "*" && right.type === "NumberLiteral" && right.value === 0) {
      return { type: "NumberLiteral", value: 0 };
    }
    if (node.op === "*" && left.type === "NumberLiteral" && left.value === 0) {
      return { type: "NumberLiteral", value: 0 };
    }

    return { ...node, left, right };
  }

  return node;
}

function formatTokens(tokens) {
  return tokens
    .filter((t) => t.type !== "EOF")
    .map((t, i) => `${String(i).padStart(2, "0")} | ${t.type.padEnd(7, " ")} | ${String(t.value)}`)
    .join("\n");
}

function printAst(node, depth = 0) {
  const pad = "  ".repeat(depth);
  if (!node) {
    return `${pad}<empty>`;
  }

  if (node.type === "NumberLiteral") {
    return `${pad}Number(${node.value})`;
  }

  if (node.type === "UnaryExpr") {
    return `${pad}Unary(${node.op})\n${printAst(node.argument, depth + 1)}`;
  }

  if (node.type === "BinaryExpr") {
    return `${pad}Binary(${node.op})\n${printAst(node.left, depth + 1)}\n${printAst(node.right, depth + 1)}`;
  }

  return `${pad}<unknown>`;
}

function runAnalysis() {
  const src = sourceInput.value.trim();
  if (!src) {
    tokensView.textContent = "No input.";
    astView.textContent = "No AST.";
    optAstView.textContent = "No AST.";
    evalView.textContent = "No result.";
    return;
  }

  try {
    const tokens = tokenize(src);
    const originalAst = parser(tokens);
    const optimizedAst = optimize(originalAst);

    const rawValue = evaluate(originalAst);
    const optValue = evaluate(optimizedAst);

    tokensView.textContent = formatTokens(tokens);
    astView.textContent = printAst(originalAst);
    optAstView.textContent = printAst(optimizedAst);

    evalView.textContent = [
      `Original Result : ${rawValue}`,
      `Optimized Result: ${optValue}`,
      `Equivalent      : ${Math.abs(rawValue - optValue) < 1e-9 ? "yes" : "no"}`
    ].join("\n");
  } catch (err) {
    tokensView.textContent = "Tokenizer / parser error";
    astView.textContent = "-";
    optAstView.textContent = "-";
    evalView.textContent = err.message;
  }
}

analyzeBtn.addEventListener("click", runAnalysis);

exampleBtn.addEventListener("click", () => {
  sourceInput.value = "((9 + 3) * (4 - 1) - (2 * (8 - 5))) + (6 / 3) + (10 - (2 + 3))";
  runAnalysis();
});

clearBtn.addEventListener("click", () => {
  sourceInput.value = "";
  runAnalysis();
});

runAnalysis();
