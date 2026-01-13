Will the following test pass?

<example>
{{example}}
</example>

For example, the test:

<item>
const foo = 123;
const bar = 456;
const baz = 789;

expect(foo + bar).toBe(baz);
</item>

...will not pass because `123 + 456` is not equal to `789`.

Respond in JSON.
