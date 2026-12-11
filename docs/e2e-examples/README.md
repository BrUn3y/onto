# Onto guided end-to-end examples

These fixtures power the guided preview at `/#demo`. Each defines an opening message, a follow-up, an editable draft, a suggested correction, a review requirement, two fictional offers, and the expected comparison. The browser cycles through the scenarios on full page loads and also lets visitors select any of them. **The guided preview runs without an API or AI.** It simulates the invitation and quote steps in one tab and does not persist the project or send messages.

| Scenario | Suggested correction | What the comparison shows |
| --- | --- | --- |
| [Residential solar](solar.json) | Budget cap of $82,000 MXN | $72,000 without CFE paperwork vs. $79,000 including it. |
| [Plumbing](plomeria.json) | Budget cap of $2,600 MXN | $1,400 without the replacement part vs. $1,950 including it. |
| [Web design](sitio-web.json) | Budget cap of $27,500 MXN | $19,800 for a static site vs. $25,400 with a visual editor. |
| [Cleaning](limpieza.json) | Finish in three days instead of five | Both include the oven. The $2,400 offer finishes in four days; the $2,850 offer meets the deadline in two. |
| [Painting](pintura.json) | Correct 55 m² to 60 m² | Both cover 60 m². The $8,700 offer excludes patching; the $10,600 offer includes it. |

## Check the guided preview

1. Open `/` and reload to check that the homepage artwork and project card advance through all five scenarios. Click the project card to go to the matching guided example. Pick any scenario from **Elegir ejemplo** and check that the homepage card updates too. **Reiniciar la demo** should restart that same scenario.
2. Send the example message and the example reply. Check that Onto asks a follow-up and shows four editable draft fields before any invitation is available.
3. Select **Aplicar corrección del ejemplo** and **Confirmar resumen**. Check that the review field matches `approvalEdit` and that there are no invitations yet.
4. Approve each invitation separately and select **Simular respuesta y cotización** for each. Check that the comparison goes from zero to one to two quotes, ordered by price, with the price, milestone, warranty, inclusions and exclusions from the fixtures.
5. Check that the comparison matches `expectedComparison.takeaway` for the suggested correction. If the confirmed brief differs, the fixed quotes should be labeled as sample offers instead of making a claim about the edited brief. Reload and verify that the next scenario starts without a confirmed draft or quotes.

## Connected workflow

The existing API supports only residential solar in Guadalajara and Zapopan. Use the [solar runbook](../ONTO-E2E-DRAFT.md) for the connected end-to-end test, which covers live Gemini, exact persistence after approval, invitations in two provider tabs, automatic refresh, private-brief isolation and duplicate-submission protection. The other four fixtures are not payloads for that API and should never be treated as solar projects.

For future connected support, each category would need an appropriate provider catalog, category-aware drafting, and quote fields for configurable requirements and different time milestones. Test with an isolated browser profile and a temporary database, exercise the approval and persistence checks from the solar runbook, and verify the fixture-specific `extraChecks`, where present. `leadTime` means time until the specified visit, completion, or delivery, not the duration of the work. All prices are fictional totals in MXN; price differences do not estimate the cost of adding an excluded item.
