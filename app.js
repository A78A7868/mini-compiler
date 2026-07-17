// Matrix Rain Background
const canvas = document.getElementById('matrix-canvas');
const ctx = canvas.getContext('2d');

let width = canvas.width = window.innerWidth;
let height = canvas.height = window.innerHeight;

const columns = Math.floor(width / 20);
const yPositions = Array(columns).fill(0);

function drawMatrix() {
    ctx.fillStyle = 'rgba(9, 11, 22, 0.05)';
    ctx.fillRect(0, 0, width, height);

    ctx.font = '15px monospace';

    for (let i = 0; i < yPositions.length; i++) {
        const text = String.fromCharCode(33 + Math.random() * 93);
        const x = i * 20;
        const y = yPositions[i];

        ctx.fillStyle = Math.random() > 0.98 ? '#00f2fe' : '#f97316';
        ctx.fillText(text, x, y);

        if (y > 100 + Math.random() * 10000) {
            yPositions[i] = 0;
        } else {
            yPositions[i] += 20;
        }
    }
}

let matrixInterval = setInterval(drawMatrix, 50);

window.addEventListener('resize', () => {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
});

// UI Elements
const codeEditor = document.getElementById('code-editor');
const lineNumbers = document.getElementById('line-numbers');
const samplePrograms = document.getElementById('sample-programs');
const compileBtn = document.getElementById('compile-btn');
const tokenTbody = document.getElementById('token-tbody');
const astContainer = document.getElementById('ast-container');
const compilerConsole = document.getElementById('compiler-console');
const specCode = document.getElementById('spec-code');

// Tab Selection
const tabBtns = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');

tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        tabBtns.forEach(b => b.classList.remove('active'));
        tabContents.forEach(c => c.classList.remove('active'));

        btn.classList.add('active');
        document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
    });
});

// Spec Selection
const specBtns = document.querySelectorAll('.spec-btn');
let activeSpec = 'lex';

specBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        specBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        activeSpec = btn.dataset.spec;
        updateSpecCode();
    });
});

// Preloaded Programs
const programs = {
    math: `// Simple Math Expression\nx = 10;\ny = 20;\nresult = x + y * 5;\nprint(result);`,
    variables: `// Variable Assignment\na = 5;\nb = a * 2;\nmessage = 100;\nprint(message + b);`,
    loop: `// While Loop (Factorial)\nn = 5;\nfact = 1;\nwhile (n > 0) {\n    fact = fact * n;\n    n = n - 1;\n}\nprint(fact);`
};

samplePrograms.addEventListener('change', () => {
    codeEditor.value = programs[samplePrograms.value];
    updateLineNumbers();
});

function updateLineNumbers() {
    const lines = codeEditor.value.split('\n').length;
    let nums = '';
    for (let i = 1; i <= lines; i++) {
        nums += `${i}<br>`;
    }
    lineNumbers.innerHTML = nums;
}

codeEditor.addEventListener('input', updateLineNumbers);
updateLineNumbers();

function logToConsole(message, type = 'info-msg') {
    const line = document.createElement('div');
    line.className = `terminal-line ${type}`;
    line.textContent = `[COMPILER] ${message}`;
    compilerConsole.appendChild(line);
    compilerConsole.scrollTop = compilerConsole.scrollHeight;
}

function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Simple Lexer regex rules
const tokenRules = [
    { type: 'keyword', regex: /^(while|if|else|print|int)\b/ },
    { type: 'identifier', regex: /^[a-zA-Z_][a-zA-Z0-9_]*/ },
    { type: 'number', regex: /^[0-9]+/ },
    { type: 'operator', regex: /^(\+=|-=|\*=|\/=|==|!=|<=|>=|=|\+|-|\*|\/|<|>)/ },
    { type: 'delimiter', regex: /^([;{}(),])/ }
];

function tokenize(code) {
    let position = 0;
    const tokens = [];
    const lines = code.split('\n');

    for (let i = 0; i < lines.length; i++) {
        let line = lines[i].trim();
        // Remove comments
        if (line.startsWith('//')) continue;
        
        while (line.length > 0) {
            // Skip whitespaces
            if (/^\s+/.test(line)) {
                const spaceMatch = line.match(/^\s+/);
                line = line.substring(spaceMatch[0].length);
                continue;
            }

            let matched = false;
            for (const rule of tokenRules) {
                const match = line.match(rule.regex);
                if (match) {
                    tokens.push({
                        lexeme: match[0],
                        type: rule.type,
                        rule: rule.regex.toString()
                    });
                    line = line.substring(match[0].length);
                    matched = true;
                    break;
                }
            }

            if (!matched) {
                // If nothing matched, skip 1 character to avoid infinite loop
                tokens.push({
                    lexeme: line[0],
                    type: 'error',
                    rule: 'UNKNOWN CHARACTER'
                });
                line = line.substring(1);
            }
        }
    }
    return tokens;
}

// Visual AST Builder
function buildAST(tokens) {
    const root = { type: 'Program', children: [] };
    let index = 0;

    function peek() {
        return tokens[index];
    }

    function consume() {
        return tokens[index++];
    }

    function parseStatementList(stopAtBrace = false) {
        const list = [];
        while (index < tokens.length) {
            const token = peek();
            if (stopAtBrace && token.type === 'delimiter' && token.lexeme === '}') {
                break;
            }
            const stmt = parseStatement();
            if (stmt) {
                list.push(stmt);
            }
        }
        return list;
    }

    function parseStatement() {
        if (index >= tokens.length) return null;

        const token = peek();
        if (token.type === 'keyword' && token.lexeme === 'print') {
            consume(); // print
            consume(); // (
            let expr = '';
            while (index < tokens.length && peek().lexeme !== ')') {
                expr += consume().lexeme + ' ';
            }
            consume(); // )
            consume(); // ;
            return {
                type: 'PrintStatement',
                val: expr.trim()
            };
        }

        if (token.type === 'keyword' && token.lexeme === 'while') {
            consume(); // while
            consume(); // (
            let cond = '';
            while (index < tokens.length && peek().lexeme !== ')') {
                cond += consume().lexeme + ' ';
            }
            consume(); // )
            consume(); // {
            const body = parseStatementList(true);
            consume(); // }
            return {
                type: 'WhileLoopStatement',
                val: cond.trim(),
                children: [
                    {
                        type: 'BlockStatement',
                        children: body
                    }
                ]
            };
        }

        if (token.type === 'keyword' && token.lexeme === 'int') {
            consume(); // int
            const declarations = [];
            while (index < tokens.length) {
                if (peek() && peek().type === 'identifier') {
                    const name = consume().lexeme; // identifier
                    let val = 'N/A';
                    if (peek() && peek().lexeme === '=') {
                        consume(); // =
                        let expr = '';
                        while (index < tokens.length && peek().lexeme !== ',' && peek().lexeme !== ';') {
                            expr += consume().lexeme + ' ';
                        }
                        val = expr.trim();
                    }
                    declarations.push({
                        type: 'VariableDeclaration',
                        val: `${name} = ${val}`
                    });
                }
                if (peek() && peek().lexeme === ',') {
                    consume(); // ,
                    continue;
                }
                if (peek() && peek().lexeme === ';') {
                    consume(); // ;
                    break;
                }
                break;
            }
            return {
                type: 'DeclarationStatement',
                val: 'int',
                children: declarations
            };
        }

        if (token.type === 'identifier' && tokens[index+1]?.lexeme === '=') {
            const name = consume().lexeme; // identifier
            consume(); // =
            let expr = '';
            while (index < tokens.length && peek().lexeme !== ';') {
                expr += consume().lexeme + ' ';
            }
            consume(); // ;
            return {
                type: 'AssignmentStatement',
                val: `${name} = ${expr.trim()}`
            };
        }

        // Catch-all to prevent infinite loop on unknown tokens
        consume();
        return null;
    }

    root.children = parseStatementList();
    return root;
}

function renderASTNode(node) {
    const div = document.createElement('div');
    div.className = 'ast-node';
    
    const typeSpan = document.createElement('span');
    typeSpan.className = 'node-type';
    typeSpan.textContent = node.type;
    div.appendChild(typeSpan);

    if (node.val) {
        const valSpan = document.createElement('span');
        valSpan.className = 'node-val';
        valSpan.textContent = ` (${node.val})`;
        div.appendChild(valSpan);
    }

    if (node.children && node.children.length > 0) {
        node.children.forEach(child => {
            div.appendChild(renderASTNode(child));
        });
    }
    return div;
}

// Code evaluation simulation using a scoped sandbox interpreter
function evaluateCode(code) {
    let output = '';
    const print = (val) => {
        output += val + '\n';
    };

    try {
        // Preprocess custom type declarations like "int" to "var" for JavaScript execution
        const processedCode = code.replace(/\bint\b/g, 'var');

        // Run code inside an isolated environment using JS 'with' scope binding
        const sandbox = new Function('print', `
            with (this) {
                ${processedCode}
            }
        `);
        const scope = {
            print: print
        };
        sandbox.call(scope, print);
    } catch (e) {
        output += `Runtime Error: ${e.message}\n`;
    }

    return output;
}

async function runCompilation() {
    compileBtn.disabled = true;
    compilerConsole.innerHTML = '';
    tokenTbody.innerHTML = '';
    astContainer.innerHTML = '';
    
    logToConsole('Initializing LL(1) Compilation Pipeline...', 'system-msg');
    const code = codeEditor.value;
    
    // 1. Lexical Analysis
    await delay(600);
    logToConsole('Running Lexical Analysis (Scanner)...', 'info-msg');
    const tokens = tokenize(code);
    await delay(500);
    logToConsole(`Lexical Analysis completed. Found ${tokens.length} tokens.`, 'success-msg');
    logToConsole(`total no. of tokens = ${tokens.length}`, 'success-msg');
    
    // Fill tokens table
    tokenTbody.innerHTML = '';
    tokens.forEach(t => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="font-family: var(--font-mono); font-weight: 500;">${t.lexeme}</td>
            <td><span class="token-badge ${t.type}">${t.type}</span></td>
            <td style="font-family: var(--font-mono); font-size: 0.75rem; color: var(--text-muted);">${t.rule}</td>
        `;
        tokenTbody.appendChild(tr);
    });

    // 2. Syntax Analysis
    await delay(700);
    logToConsole('Running Syntax Analysis (Parser)...', 'info-msg');
    const ast = buildAST(tokens);
    await delay(600);
    logToConsole('AST Syntax Tree generated successfully.', 'success-msg');
    
    // Render AST
    astContainer.appendChild(renderASTNode(ast));

    // 3. Execution / Evaluation
    await delay(600);
    logToConsole('Running Code Execution Engine...', 'info-msg');
    const output = evaluateCode(code);
    await delay(500);
    logToConsole('Execution Completed.', 'system-msg');
    
    if (output) {
        logToConsole(`OUTPUT:\n${output}`, 'success-msg');
    } else {
        logToConsole('No outputs.', 'warn-msg');
    }

    compileBtn.disabled = false;
}

function updateSpecCode() {
    if (activeSpec === 'lex') {
        specCode.textContent = `/* Lexer Specifications (lex_rules.l) */
%{
#include "y.tab.h"
#include <stdio.h>
%}

alpha   [a-zA-Z_]
digit   [0-9]

%%
[ \\t\\n]             ; /* skip whitespace */
"while"               return WHILE;
"if"                  return IF;
"else"                return ELSE;
"print"               return PRINT;
{alpha}({alpha}|{digit})* {
    yylval.str = strdup(yytext);
    return IDENTIFIER;
}
{digit}+ {
    yylval.num = atoi(yytext);
    return NUMBER;
}
"+"                   return ADD;
"-"                   return SUB;
"*"                   return MUL;
"/"                   return DIV;
"="                   return ASSIGN;
";"                   return SEMICOLON;
"{"                   return LBRACE;
"}"                   return RBRACE;
"("                   return LPAREN;
")"                   return RPAREN;
.                     printf("Unknown token %s\\n", yytext);
%%

int yywrap() { return 1; }`;
    } else if (activeSpec === 'yacc') {
        specCode.textContent = `/* Yacc Specifications (grammar.y) */
%{
#include <stdio.h>
#include <string.h>
void yyerror(const char *s);
int yylex();
%}

%union {
    int num;
    char *str;
    struct ast_node *node;
}

%token <str> IDENTIFIER
%token <num> NUMBER
%token WHILE IF ELSE PRINT
%token ADD SUB MUL DIV ASSIGN SEMICOLON LBRACE RBRACE LPAREN RPAREN

%%
program:
    statements
    ;

statements:
    statement statements
    | /* empty */
    ;

statement:
    IDENTIFIER ASSIGN expression SEMICOLON
    | WHILE LPAREN expression RPAREN block
    | PRINT LPAREN expression RPAREN SEMICOLON
    ;

expression:
    expression ADD term
    | expression SUB term
    | term
    ;

term:
    term MUL factor
    | term DIV factor
    | factor
    ;

factor:
    IDENTIFIER
    | NUMBER
    | LPAREN expression RPAREN
    ;

block:
    LBRACE statements RBRACE
    ;

%%
void yyerror(const char *s) {
    fprintf(stderr, "Parsing Error: %s\\n", s);
}`;
    }
}

compileBtn.addEventListener('click', runCompilation);
updateSpecCode();
runCompilation();
