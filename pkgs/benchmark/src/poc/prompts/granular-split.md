I need you to extract individual examples `string[]` so that each example `string` can be used to run the following prompt:

<prompt>
{{prompt}}
</prompt>

The examples to extract from are:

<examples>
{{examples}}
</examples>

Stick to the following format for each example (use verbatim names and test from the extracted examples, make sure all the variables referenced in the test are defined and the correct formula is used):

const salmon = 99;
const tiger = 1;
const parrot = 100;
expect(salmon + tiger).toBe(parrot);

Respond in JSON.
