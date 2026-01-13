In the following code, which tests won't pass?

<examples>
{{examples}}
</examples>

For example, the test:

<item>
const foo = 123;
const bar = 456;
const baz = 789;

expect(foo + bar).toBe(baz);
</item>

...won't pass because `123 + 456` is not equal to `789`.

Respond in JSON.
