# Shared functions and demo tools: list of functions

[How to read this list](README.md)

## Everywhere

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| S-APP-1 | Bosnian and English | One switch for the whole interface. | 1 | `Actions.lang` |
| S-APP-2 | Windows | One window at a time, with a close button. | 1 | `Actions.close` |
| S-APP-3 | Change log | The page "Promjene" shows colleagues what was changed, with a filter by area. | 1 | `Actions.logArea` `js/data/changelog.js` |

## Only for the demo, not built in staging

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| S-DEMO-1 | Change role | Customer, Business or Admin with one click. Replaced by real sign-in. | – | `Actions.role` |
| S-DEMO-2 | Reset the demo data | Puts all invented data back. | – | `Actions.resetAsk` `Actions.resetYes` |
| S-DEMO-3 | Examples of shops | Shops with different combinations of services. They become test data. | – | `Actions.examples` `Actions.exampleOpen` |
| S-DEMO-4 | Move an order one step | The customer page plays the part of the shop. | – | `Actions.demoStep` |
