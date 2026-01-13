Generate minimal needed `context` value that will make sense for the following prompt:

<prompt>
{{prompt}}
</prompt>

`example` will be individual example `string` of `string[]` extracted from:

<examples>
{{examples}}
</examples>

The context must be an excerpt from examples needed to verify individual example correctness. The context will be used for every example verification and must be universal.

Respond in JSON.
