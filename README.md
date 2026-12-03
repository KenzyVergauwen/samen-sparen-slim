# Samen Sparen Slim

Build a modern, intuitive, and robust personal finance & zero-based envelope budgeting web application for couples. **The entire user interface (UI), labels, buttons, placeholders, and notifications must be in Dutch**, using Euro (€) currency formatting (`€ 1.250,00`).

### 1. Tech Stack & Multi-Device Sync (Lovable Cloud)
- Use **Lovable Cloud** (Lovable's built-in native database and authentication) for user login and real-time database synchronization so two partners can access, edit, and manage the shared household budget simultaneously from different devices.
- Implement a shared household workspace concept: allow one partner to create a household and invite the second partner (e.g., via a simple invite code or email link) so both accounts read and write to the exact same accounts, pots, income, and transactions in real time.
- Include a clean login/register flow in Dutch, plus a "Demo Data laden" button on first login so the dashboard is immediately understandable and testable.

### 2. Core Data Architecture & Logic
1. **Physical Savings Accounts (`Spaarrekeningen`):**
   - Users can create, edit, and delete physical bank accounts (e.g., "Gezamenlijke Spaarrekening", "Spaarrekening Vaste Lasten", "Persoonlijke Spaarrekening Partner 1", "Persoonlijke Spaarrekening Partner 2").
   - Each account tracks its **actual physical balance (`Actueel saldo`)**.
   - **Strict Rule:** The actual balance of a shared savings account is always equal to the sum of all virtual pots assigned to it (plus an automatic `"Nog niet toegewezen"` buffer pot if unallocated money exists on that account).

2. **Virtual Budgeting Pots (`Spaarpotjes`):**
   - Each pot belongs to **strictly ONE physical savings account** (1-to-many relationship: one account has multiple pots).
   - Each pot has:
     - Name & Icon/Color (e.g., "Dieren", "Activiteiten", "Kapper").
     - Linked Savings Account (`Gekoppelde spaarrekening`).
     - Current balance (`Huidig saldo` — unused money rolls over automatically at the end of the month).
     - Monthly budgeted target (`Maandelijks budget`, e.g., € 200 for Dieren, € 100 for Activiteiten, € 70 for Kapper).

3. **Personal Savings Goals (`Persoonlijke Spaardoelen - € 10.000`):**
   - Dedicated section/cards for **Partner 1** and **Partner 2**, each linked to their respective personal savings account with a target goal of **€ 10.000** (editable target).
   - Tracks current personal balance (`Actuele stand`), remaining amount to reach € 10.000, visual progress bar, and **estimated months remaining (`Nog X maanden tot doel`)** based on the current monthly surplus split.

### 3. Key User Flows & Features (Robust & Self-Explanatory UX)

#### Flow A: Dashboard Overview (`Overzicht`)
- Clean, scannable layout with top summary KPI cards:
  - Total Household Savings (`Totaal spaargeld`)
  - Monthly Income (`Maandelijkse inkomsten`)
  - Total Monthly Budgeted Pots (`Totaal gebudgetteerd`)
  - Monthly Savings Surplus (`Maandelijks spaaroverschot` = Income minus Budgeted Pots)
- Visual breakdown of Physical Savings Accounts, expandable to show the virtual pots inside each account.

#### Flow B: Monthly Income & Budget Setup (`Inkomsten & Budget`)
- Manage multiple monthly income sources (e.g., "Loon Partner 1", "Loon Partner 2", "Extra inkomsten" — e.g., totaling € 3.000).
- Live calculation bar showing:
  - `Totale Inkomsten` (€ 3.000)
  - `- Totaal Gebudgetteerde Potjes` (e.g., € 1.800)
  - `= Beschikbaar Spaaroverschot` (e.g., € 1.200)
- **Automatic 50/50 Personal Savings Preview:**
  - Automatically divides the remaining surplus by 2 (`€ 600 per persoon`).
  - Shows a clear simulation per partner:
    - Current balance (`Actuele stand`)
    - Addition this month (`+ € 600 deze maand`)
    - New projected balance (`Nieuwe stand`)
    - Remaining to € 10.000 goal & estimated months left (`Nog X maanden te gaan`).

#### Flow C: End-of-Month Allocation Wizard (`Maandafsluiting / Geld Verdelen`)
- A prominent, step-by-step action modal/page used when salaries are deposited at the end of the month.
- **Bank Transfer Guide (`Overschrijfadvies per rekening`):** Groups all monthly pot budgets by their linked physical savings account so the user sees exact transfer instructions:
  - *Example:* "Maak **€ 370** over naar **Spaarrekening A** (voor: Dieren € 200, Activiteiten € 100, Kapper € 70)."
  - *Example:* "Maak **€ 600** over naar **Persoonlijke Spaarrekening Partner 1**."
  - *Example:* "Maak **€ 600** over naar **Persoonlijke Spaarrekening Partner 2**."
- Includes checkboxes per bank transfer so the user can check them off while doing their actual banking, followed by a primary confirmation button: **"Verdeling bevestigen & saldi bijwerken"**, which atomically adds the budgeted amounts to every pot, updates all physical account balances, and logs the monthly allocation in history.

#### Flow D: Expense Tracking & Internal Reallocation (`Uitgaven & Verschuiven`)
- **Quick Expense Button (`+ Uitgave registreren`):** Always accessible via a floating action button or top header button.
  - Select Pot (e.g., "Kapper"), enter Amount (e.g., `€ 50`), optional description & date.
  - **Atomic Balance Update:** Deducting € 50 from "Kapper" automatically deducts € 50 from both the "Kapper" pot AND its linked physical savings account, and records it in a clean transaction log (`Transactiehistoriek`).
- **Move Money Between Pots (`Geld verschuiven`):**
  - Simple modal to transfer money from one pot to another (e.g., move € 30 from "Activiteiten" to "Kapper").
  - If both pots are on the same physical savings account, only the virtual pot balances change.
  - If the pots are on different physical savings accounts, display a clear badge/reminder: *"Let op: maak ook € 30 over van [Rekening A] naar [Rekening B]"* and update both account balances accordingly.

### 4. Design & UX Guidelines
- Aesthetic: Calm, trustworthy fintech design (soft neutral background, crisp white cards, subtle borders, emerald green for savings/positive surplus, soft amber/coral warnings if a pot goes negative).
- Mobile-first responsive design so both partners can log expenses quickly on their phones while doing groceries or visiting the hairdresser, while offering a spacious multi-column view on desktop.
- Enforce strict data integrity (prevent negative inputs where invalid, clear confirmation dialogs for destructive actions, toast notifications in Dutch after every action).

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/2c12e366-48af-48a8-9b0b-c48606b62bb5).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
