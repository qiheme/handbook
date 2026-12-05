# Logging

What a running project records, where each kind of record goes, and what is never in one. One set of rules for apps, functions, sites, scripts and libraries.

**Status: Proposed** ([D29](../decisions.md)). No repo follows this page yet. Checked on 2026-12-02 in the two public repos: `Travel-OS` writes tagged `console` lines in five places across four files and has no event table and no error tracker; `cobalt` logs nothing. The private repos were not checked. Until a repo builds it, treat this page as the recommended shape, not as established practice.

## Three kinds of record

Every record is one of three kinds, and each kind has one home. **Decide the kind first. Never put one kind's detail in another kind's home.**

| Kind | Answers | One record per | Home | Read by |
| --- | --- | --- | --- | --- |
| **Log line** | What happened in this one run? | Request, response, job run, call to an outside service, handled failure | The runtime's own log ([below](#where-a-log-line-goes)) | Whoever is finding one fault |
| **Event** | How often, and for how many people? | Thing a person did, answer the app gave, call the app made | A table in the project's own database ([below](#events)) | Whoever is counting |
| **Error report** | What broke that nobody planned for? | Uncaught error | An error tracker. **Open** ([O6](../decisions.md#open)) | Whoever has to fix it |

The reason for three: they are read for different jobs and grow at different speeds. A log line holds the detail of one request and is thrown away after days. An event is one small row that is counted for months. Request detail in the events table makes it large and slow to count. Counts kept only in a log disappear when the log does.

## What is never recorded

**No record of any kind holds what a person typed, what a request carried, or a secret.** A log is a copy of the data with weaker protection: no row-level security, its own retention, and more people and vendors who can read it.

| Never | Record this instead |
| --- | --- |
| Anything a person typed or uploaded: names, messages, notes, amounts, document numbers | That it was saved, and the row's internal id |
| Email addresses, phone numbers, street addresses | The account's internal id |
| A request body or a response body | Its size in bytes, and the status |
| Headers, cookies, tokens, keys, connection strings | Nothing |
| A full URL or a query string | The route's name, from a fixed list. A URL can carry a token or an id |
| Another service's own error message, or a stack trace | A code from a fixed list ([Security](security.md#rules)) |
| A model prompt, or a model's output | The model's name, the token counts and the duration |
| A location, or anything that fingerprints a device | Phone, tablet or desktop |

If a fault cannot be understood without a body, keeping one is a decision record of its own ([Architecture](architecture.md)), with a date after which the body is deleted.

## One logger per repo

**One module writes records. Nothing else calls `console`.** In an app it is `src/lib/log.ts`. In functions it is `supabase/functions/_shared/log.ts`. ESLint's `no-console` rule is on for every other file.

| Rule | Why |
| --- | --- |
| The logger is handed the place it writes to | A test hands it a list and reads the list back. No test prints, and none needs a network ([Testing](testing.md)) |
| A record is a fixed name plus fields: `log.warn('db.read_failed', { table, code })` | A message built from data is how typed text gets into a log. A fixed name can be counted and searched |
| The names are one typed list, in the logger's file | The list is the documentation, and a test can fail when a name is missing from it |
| Fields come from an allowed list: ids, codes, counts, sizes, durations, statuses | The never-list is enforced in one place, not remembered in fifty |
| Writing a record never throws and never delays the caller | A failure to log must not become a failure to save |
| No logging library | `console` and one small file do the job. A library is a new dependency, and that starts with an issue ([Security](security.md#rules)) |

Two things are not in the kit yet, because this page is not decided: the logger file, and `no-console` in the kit's lint config. The first repo to build the logger contributes it to the [kit](../kit/README.md). The lint rule is added in the pull request that decides D29.

## Levels

| Level | Use it when | In production |
| --- | --- | --- |
| `error` | Something failed and a person has to look | On |
| `warn` | Something unexpected was handled: a row that would not parse, a retry | On |
| `info` | A normal milestone: a request served, a job run, a call to an outside service | On for server code. Off in the browser |
| `debug` | Detail while building | Off |

## Where a log line goes

| Runtime | Home | What to write |
| --- | --- | --- |
| Supabase Edge Function | Standard output, one JSON object per line. The host keeps it with the function's logs | One line when a request ends: route, status, duration, request id. One line for each call to an outside service |
| Scheduled job | The same | One line per run: how many items, how many failed, the duration |
| Browser | The console, `warn` and `error` only | Nothing may depend on it. Nobody reads a visitor's console, so a failure that matters is also an event or an error report |
| Static site | Nowhere | It has no running code to log |
| GitHub Actions | The workflow's log | Never echo a secret or print the whole environment |
| Script or CLI | Results to standard output, diagnostics to standard error, a non-zero exit code on failure | The result can be piped, and a failure stops the pipeline |
| Library | Nowhere. It returns or throws | The app that uses it decides what to record |

How long a host keeps its logs depends on the plan. Look it up and write the period in the repo's `docs/architecture.md`. Do not assume it.

## Request ids

**Every request to a function gets an id, and every record made while serving it carries that id.**

1. Take the caller's `x-request-id` header when it is a UUID. Otherwise make one.
2. Put it on every log line for that request.
3. Store it on any event written during the request.
4. Return it in the response's `x-request-id` header.

The reason: it is the only path from "this event says the save failed" to the log lines of that one request. A header that is not a UUID is ignored because it is text from outside, and it would be written into the log as it came.

## Events

For a project that needs to count use. A project that does not, writes none.

| Rule | Why |
| --- | --- |
| Events go to a table in the project's own database | No new vendor, no script from another company on the page, and the data stays under the project's own rules. A hosted analytics service is a new vendor: it starts with an issue and a decision record |
| Row-level security is on, and no policy lets a signed-in user read events | [Data](data.md#rules-for-every-table). Only the owner reads them |
| One event per thing that happened, written when it ends | A call is one row that says it was made, whether it worked and how long it took. A row at the start and another at the end say the same thing twice |
| Every event has the same fields: name, time, account id, session id, place in the app, outcome, release | Any two events can be counted together |
| The names are a typed list, and a test fails when a listed action has no event | An event nobody added is the usual gap, and nobody notices it until the number is needed |
| The README lists everything the project records about a person, in one place | It is the input for the privacy page, and the first thing a user or a lawyer asks for |

How long events are kept, and whether a person can turn them off, are the owner's decisions for each project. The handbook sets neither.

## Errors

**Open** ([O6](../decisions.md#open)): a hosted error tracker, or none. Until that is decided:

- A function catches at the top of its handler, writes one `error` line with a code and the request id, and returns the failure as data ([Security](security.md#rules)).
- An app shows its error state. Nothing is sent anywhere.

## Where it is written down

**`docs/architecture.md` says what the repo records**: the logger's file, the list of names, where each kind goes and how long it is kept ([Architecture](architecture.md)). A change to any of those is a decision record. The reason: the list of what is recorded is a promise to the people using the product, and a promise kept only in code is found by nobody.

The kit's architecture template has no heading for this yet. It gets one in the pull request that decides D29.

## Checking a pull request

1. No `console` call outside the logger.
2. Every new record has a fixed name, and fields from the allowed list.
3. Nothing on the never-list can reach a field. Follow each value back to where it came from.
4. A new function writes one line per request and carries the request id.
5. A new event name is in the typed list, in the README's list and in the test.
