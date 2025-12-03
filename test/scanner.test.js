const assert = require('assert');
const { test, describe } = require('node:test');
const Scanner = require('../src/scanner');
const JavaScriptScanner = require('../src/jsScanner');
const HTMLScanner = require('../src/htmlScanner');

describe('JavaScriptScanner', () => {
    test('should identify functions and calls', () => {
        const jsCode = `
            function foo() {
                bar();
            }
            function bar() {
                // do nothing
            }
            const baz = () => {
                foo();
            }
        `;
        const scanner = new JavaScriptScanner();
        const result = scanner.scan(jsCode, 'test.js', 'file_1', 1);

        assert.strictEqual(result.functions.length, 3);
        assert.strictEqual(result.functions.find(f => f.name === 'foo').name, 'foo');
        assert.strictEqual(result.functions.find(f => f.name === 'bar').name, 'bar');
        // Variable name inference for arrow function
        assert.strictEqual(result.functions.find(f => f.name === 'baz').name, 'baz');

        assert.strictEqual(result.calls.length, 2);
        assert.ok(result.calls.find(c => c.callerName === 'foo' && c.calleeName === 'bar'));
        assert.ok(result.calls.find(c => c.callerName === 'baz' && c.calleeName === 'foo'));
    });

    test('should identify DOM manipulations', () => {
        const jsCode = `
            function update() {
                const el = document.getElementById('my-id');
                const btn = document.querySelector('#submit-btn');
            }
        `;
        const scanner = new JavaScriptScanner();
        const result = scanner.scan(jsCode, 'test.js', 'file_1', 1);

        assert.strictEqual(result.domManipulations.length, 2);
        assert.ok(result.domManipulations.find(d => d.functionName === 'update' && d.elementId === 'my-id'));
        assert.ok(result.domManipulations.find(d => d.functionName === 'update' && d.elementId === 'submit-btn'));
    });
});

describe('HTMLScanner', () => {
    test('should identify elements with IDs', () => {
        const htmlCode = `
            <html>
                <body>
                    <!-- @desc: The main container -->
                    <div id="container">
                        <button id="btn">Click me</button>
                    </div>
                </body>
            </html>
        `;
        const scanner = new HTMLScanner();
        const result = scanner.scan(htmlCode, 'test.html', 'file_2', 1);

        assert.strictEqual(result.elements.length, 2);
        const container = result.elements.find(e => e.id === 'container');
        assert.ok(container);
        assert.strictEqual(container.description, 'The main container');

        const btn = result.elements.find(e => e.id === 'btn');
        assert.ok(btn);
    });
});

describe('Scanner Integration', async () => {
    // We can't easily test full file system scan without mocking fs,
    // but we can verify the Scanner class structure and logic if we mock scanDirectory/scanFile
    // or just run it on a temp dir. For now, rely on unit tests for components.
});
