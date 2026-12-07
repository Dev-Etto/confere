# Business calendars

Money moves on business days only. A calendar tells confere which days those are, so settlement terms such as D+2 skip weekends and holidays.

## Use the calendar of whoever settles the money

Pick the calendar of the **bank or PSP that settles the payment**, not the calendar of your company. A payment due on a bank holiday settles on the bank's next business day, even if your office was open that day.

## Brazil

`calendars.br()` is the national calendar as banks settle, following the [ANBIMA national holiday calendar](https://www.anbima.com.br/feriados/feriados.asp):

| Holiday                             | Date                                  |
| ----------------------------------- | ------------------------------------- |
| Confraternização Universal          | January 1                             |
| Carnival (Monday and Tuesday)       | 48 and 47 days before Easter          |
| Good Friday                         | 2 days before Easter                  |
| Tiradentes                          | April 21                              |
| Labor Day                           | May 1                                 |
| Corpus Christi                      | 60 days after Easter                  |
| Independence Day                    | September 7                           |
| Nossa Senhora Aparecida             | October 12                            |
| Finados                             | November 2                            |
| Proclamation of the Republic        | November 15                           |
| Zumbi and Black Consciousness Day   | November 20 (since 2024)              |
| Christmas                           | December 25                           |

Carnival is not a national holiday by law, but banks do not settle on it. To leave it out, use `calendars.br({ carnival: false })`. Ash Wednesday is a business day: banks open at noon.

```ts
import { calendars } from "confere";

const calendar = calendars.br();

calendar.isBusinessDay("2026-11-20"); // false
calendar.addBusinessDays("2026-02-13", 1); // "2026-02-18" (weekend and Carnival skipped)
```

### State and city holidays

State and city holidays depend on where the money is settled, so they are not in `calendars.br()`. Add them with `.add()`. It returns a new calendar and leaves the national one untouched:

```ts
const national = calendars.br();

const saoPaulo = national.add(
  { month: 1, day: 25 }, // city anniversary
  { month: 7, day: 9 }, // state: Revolução Constitucionalista
);
```

## Your own calendar

`CustomCalendar` takes a weekend and three kinds of holiday:

```ts
import { CustomCalendar, Weekday } from "confere";

const calendar = new CustomCalendar({
  weekend: [Weekday.Friday, Weekday.Saturday],
  holidays: [
    "2026-12-02", // one date
    { month: 12, day: 25 }, // every year
    (year) => (year >= 2030 ? `${year}-03-01` : undefined), // computed per year
  ],
});
```

Calendars are immutable. `.add()` and `.remove()` return a new calendar:

- `.remove({ month: 12, day: 25 })` removes the holiday from every year.
- `.remove("2026-12-25")` makes only that date an exception, for a holiday cancelled one year. A weekend day is still not a business day.
- `.add("2026-12-25")` makes an exception date a holiday again.

`addBusinessDays(date, n)` counts `n` business days after `date`: Friday plus one is Monday. With `0`, it returns `date` itself if it is a business day, otherwise the next business day.
