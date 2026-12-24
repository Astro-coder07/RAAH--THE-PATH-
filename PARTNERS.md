# Adding a partner organisation

Ask the organisation to confirm in writing:

1. It agrees to be listed in RAAH.
2. The phone number and email shown are its own, and who answers them.
3. Its hours and how soon it replies to a callback request.
4. How it handles under-18 cases (POCSO reporting) and keeps details private.
5. How to ask to be removed.

Check the number by calling it, then add an entry to `data/partners.json`:

```json
[{ "name": "", "type": "NGO", "city": "", "hours": "", "phone": "", "email": "", "agreed_on": "YYYY-MM-DD" }]
```

Entries without a name, an agreement date and a phone or email are not shown. Recheck each one regularly.
