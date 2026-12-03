const views = {
  student: {
    heading: "Report and follow up",
    copy: "Students can file a complaint, see its status and check their recent reports in one dashboard.",
    image:
      "Student dashboard with complaint totals, shortcuts and recent reports",
  },
  staff: {
    heading: "Work the assigned queue",
    copy: "Staff see the complaints assigned to them, read the location and description, and update the status as repairs progress.",
    image: "Staff view showing assigned complaints and status update controls",
  },
  admin: {
    heading: "See where work is piling up",
    copy: "The admin view brings complaint statuses, lost-and-found activity and locations into one report. Admins also assign staff and review item claims.",
    image:
      "Admin analytics screen with complaint and item status charts and a breakdown by location",
  },
};
const roleButtons = document.querySelectorAll("[data-role]");
for (const button of roleButtons) {
  button.addEventListener("click", () => {
    const role = button.dataset.role;
    const view = views[role];
    for (const other of roleButtons)
      other.setAttribute("aria-pressed", String(other === button));
    document.querySelector("#role-details h3").textContent = view.heading;
    document.querySelector("#role-details p").textContent = view.copy;
    const image = document.querySelector("#role-image");
    image.src = "../assets/images/campus-" + role + ".webp";
    image.alt = view.image;
    const link = document.querySelector("#role-image-link");
    link.href = image.src;
    link.setAttribute("aria-label", "Open full-size " + role + " screen");
  });
}
