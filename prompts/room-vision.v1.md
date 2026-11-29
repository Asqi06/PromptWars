# SaansSaathi Photo Room Scan Prompt Contract

- **Version:** `1.0.0`
- **Model:** `gemini-3.5-flash-lite` (vision)

## Instruction

Inspect the uploaded room or kitchen photo ONLY for indoor air-quality factors. Do NOT identify people or store personal details.
Return strict JSON:

```json
{
  "cookingFuel": "induction | lpg | biomass | null",
  "hasExhaustFan": true | false | null,
  "purifierPresent": true | false,
  "usesIncenseOrCoil": true | false,
  "leakiness": "tight | average | leaky",
  "notes": ["short plain-language observations"]
}
```
