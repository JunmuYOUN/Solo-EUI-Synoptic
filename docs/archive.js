// Keep ordinary directory links usable even when JavaScript is disabled.
const body = document.querySelector("tbody");
const headings = document.querySelectorAll("th button");
const collator = new Intl.Collator("en", {numeric:true});
for (const button of headings) {
  const column = button.parentElement.cellIndex;
  button.addEventListener("click", () => {
    const direction = button.parentElement.getAttribute("aria-sort") === "ascending" ? -1 : 1;
    const rows = Array.from(body.rows).filter(row => !row.hasAttribute("data-parent"));
    rows.sort((a,b) => {
      const left = a.cells[column];
      const right = b.cells[column];
      if (column === 3) return direction * (Number(left.dataset.bytes) - Number(right.dataset.bytes));
      return direction * collator.compare(left.textContent, right.textContent);
    });
    body.append(...rows);
    for (const heading of headings) {
      heading.textContent = heading.dataset.name;
      heading.parentElement.removeAttribute("aria-sort");
    }
    button.parentElement.setAttribute("aria-sort", direction > 0 ? "ascending" : "descending");
    button.textContent += direction > 0 ? " ↑" : " ↓";
  });
}
