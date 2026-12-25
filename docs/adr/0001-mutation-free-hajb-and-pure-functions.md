# 0001-mutation-free-hajb-and-pure-functions

Refactor `applyHajbRules` and all faraidh logic functions to be pure — returning new objects instead of mutating their inputs. The current pattern of `present.grandson = 0` inside hajb works only because the caller passes a shallow spread copy; a future developer could pass the original reducer state and corrupt it. Switching to return-value semantics eliminates this class of bugs entirely.
