# Troubleshooting

## Paraglide in Tauri

Most SPAs do not work well with cookies, so `localStorage` is used as the first
strategy for Paraglide when running in Tauri. This solves most issues with
language detection and persistence.

## PocketBase error responses

PocketBase returns validation errors per field:

```javascript
try {
    await pb.collection("example").create({
       "title":       "ab", // require at least 3 characters
       "description": "",   // must be nonempty
    });
} catch (err) {
    console.log(err.response);
    // Output:
    // {
    //     "code": 400,
    //     "message": "Failed to create record.",
    //     "data": {
    //         "description": {
    //             "code": "validation_required",
    //             "message": "Missing required value."
    //         },
    //         "title": {
    //             "code": "validation_min_text_constraint",
    //             "message": "Must be at least 3 character(s)."
    //         }
    //     }
    // }
}
```
