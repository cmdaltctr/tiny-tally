# Recording transactions

A transaction is money that came in, went out, or moved between your own accounts. Most come in by [importing](./importing); this page is about entering them yourself.

![Transactions for this financial year](/shots/transactions.webp)

## New expense, income or transfer

Use the buttons on the Transactions page or the dashboard, or the Transaction menu:

| | Mac | Windows / Linux |
|---|---|---|
| New expense | <kbd>⌘E</kbd> | <kbd>Ctrl E</kbd> |
| New income | <kbd>⌘I</kbd> | <kbd>Ctrl I</kbd> |
| New transfer | <kbd>⌥⌘T</kbd> | <kbd>Ctrl Alt T</kbd> |

![Editing an expense](/shots/transaction-editor.webp)

Fill in the **Amount** and **Date**, the account it was **Paid from** (or *Deposited to*), and a **Category**. The rest is optional:

- **Tax code**: filled in from the category's usual tax code. Tiny Tally works out the GST or tax included; you can change the figure if your receipt says otherwise.
- **Paid to** or **Received from**: pick a contact, or add a new one right there.
- **Description**.

If one of your [rules](./importing#rules) matches, the category is filled in for you, with a note saying which rule.

**Save & new** saves and starts another straight away.

A transfer moves money between two of your accounts, such as paying off a credit card or putting money aside for tax. It isn't income or an expense.

### Splitting across categories

One payment can be for more than one thing. A phone bill might be mobiles and internet; a hardware store run might be stock and tools. Click **Split across categories** under the category to give each part its own line.

Whatever was on the form becomes the first line, and the last line takes what's left of the amount. Usually you pick the categories and type one amount. **Add line** adds another. Each line has its own tax code and GST, worked out for you, and an optional description. Under the lines it says whether they add up to the amount, and the transaction can't be saved until they do.

Remove lines until one is left and it goes back to an ordinary transaction on that category.

At the bank it's still one payment, so reconciling doesn't change. The reports, the BAS and the tax return put each line in its own category. In the list a split shows as *Split · Telephone, Internet*, and searching for any of its categories or line descriptions finds it. A split can repeat like any other transaction. It can't be a refund, and all its lines are on the same side: expense categories for an expense, income categories for income.

### Refunds

Money back from a supplier isn't income: it takes away from what you spent. Choose **Income**, turn on **Refund from a supplier**, and pick the expense category it came off. It comes off that category's total, and off the GST you claimed. Paying a customer back works the same way: **Expense**, **Refund to a customer**, and the income category it came off. In the list a refund shows as *Refund · Category*.

A category that has transactions can't switch between income and expense, because that would turn them all into refunds. Make a new category instead.

## Receipts and attachments

**Attach receipt**, or drop a file on the window while a transaction is open. PDFs and photos (JPEG, PNG, GIF, WebP, HEIC) up to 25 MB are kept inside the books file. Big photos are shrunk to a sensible size. A paperclip shows in your lists, and you can view each file, save a copy, or remove it.

Invoices and bills take attachments the same way.

## Repeating

Turn on **Repeat this** for things that happen on a schedule, such as rent or a subscription: every week, 2 weeks, month, 3 months or year. See [Recurring transactions](./recurring).

## Finding and filtering

The Transactions page filters by **Period** (or **Custom dates**, with a from and to date), **Account**, a **Search** and the *All / Expenses / Income / Transfers* switch, with the money in, out and net for what's showing. The list loads more as you scroll. **Export CSV** saves everything that matches, not just what's loaded.

## Changing and deleting

Click a transaction to open it. **History** shows every change to it; **Delete** removes it.

Payments on an invoice or bill open that document instead, since they're changed from there.

If someone changes the same transaction in another tab or window while you have it open, Tiny Tally won't let your save quietly overwrite theirs. Close it, open it again, and make your change.

Transactions on or before the [lock date](./your-books-file#locking-past-periods) can't be changed.
