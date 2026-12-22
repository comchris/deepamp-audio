# Models

Models is for reading what the endpoints on this lane actually answer: the model list, what each model can be asked to do, and which one the next take will use.

![The Models section of the DEEPAMP panel, open, shot from the running build](screenshots/v0.1.0/models__open__968x2584.png)

The frame above shows the section before the lane list lost its task node and gained its kind-word groups; the inventory below describes what is on the screen now.

1. **What is on the screen, top to bottom.**
   1. The header line: how many models answered for this lane, how many serve neither lane, and which one is selected.
   2. Two sections in the lane list — the TTS list and the STT list; there is no task lane. A task-route row files under the section its own tokens name and stays a readout there: the hover says the section's job kind chooses it, and a click selects nothing.
   3. The group list beside them: everything, the kind-word groups the rows file under (voice, separate, generate for sfx and music, voice convert), and the groups the dispatch select uses — library and form sort models the same way on purpose. A trailing `other` bucket holds only the models valid for neither lane; a row one section runs but not the other belongs to that section, not to the bucket.
   4. The filter field. It narrows the item list only: it changes no state, sends nothing, and does not move the group counts.
   5. The model rows. A filled dot means that build is resident on this lane, a hollow one means it is not. The row carries the name; the hover carries the family, the quant, what the model is for, and how it handles a voice.
   6. `refresh` — re-read this lane's list from its endpoints.

2. **Use it.** Press `refresh`, type a word in the filter, press a row: that model is what the next take on that lane asks for. Press a row you cannot pick and the hover names the reason instead of doing nothing.

3. **What it refuses.**
   1. A model no endpoint listed is not in the list. This section is what the engines answered, not a catalogue.
   2. A model nothing has described is labelled `unknown`, not guessed into a kind. A model whose task token this table does not know stays visible in an unnamed group rather than vanishing.
   3. A filter that matches nothing says so and names how many are in the view.
   4. Nothing is read on a timer. The list is read when the section opens and when you press `refresh`.

4. **Details.** The dot is a fact about the endpoint, not about your choice: only the highlighted row is a selection, and a resident build gets no colour of its own so that one colour cannot mean two opposite things. The counts on the group names are the whole lane, not what your filter is showing. What a dispatch then refuses, and why `force` exists, is `AGENTS.md` 5.9.

**Also:** [../README.md](../README.md) for the verbs, [../AGENTS.md](../AGENTS.md) for the rules, [../CHANGELOG.md](../CHANGELOG.md) for what changed.
