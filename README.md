# AuthLog Monitor

Triage suspicious patterns in synthetic authentication logs.

## Run the demo

Download or clone the repository, then open `index.html` in a modern browser. The interface and sample data run on your machine with no dependencies or backend.

The fixture produces eight events, six failures and three alerts. Three failures for the same user and source trigger an alert. A subsequent success with at least three failures still in the rolling window triggers a second alert. These are triage signals; three ordinary password mistakes can create an alert.

## Implementation

- `index.html` contains the interface and styling.
- `app.js` contains the sample data, logic and rendering.
- The examples use fictional records. File input and analysis stay in your browser.
