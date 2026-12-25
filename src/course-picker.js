// A shared listbox keeps course menus compact independently of the browser's
// native select and datalist popups. The original fields still handle changes.
export function connectCoursePicker(sheet) {
  const menu = document.createElement("div");
  menu.id = "course-picker-list";
  menu.className = "course-picker-list";
  menu.setAttribute("role", "listbox");
  menu.hidden = true;
  document.body.append(menu);

  const selector = "[data-course-picker]";
  const viewport = window.visualViewport;
  const searchKey = value => value.toLowerCase().replace(/[\s·･.,()\-]/g, "");
  let owner = null;
  let control = null;
  let courses = [];
  let visibleCourses = [];
  let active = -1;
  let typed = false;
  let typeahead = "";
  let lastKeyTime = 0;

  function close() {
    if (!owner) return;
    owner.setAttribute("aria-expanded", "false");
    owner.removeAttribute("aria-activedescendant");
    menu.hidden = true;
    menu.replaceChildren();
    owner = null;
  }

  function position() {
    if (!owner) return;
    const {left, top, bottom, right, width} = owner.getBoundingClientRect();
    const viewLeft = viewport?.offsetLeft ?? 0;
    const viewTop = viewport?.offsetTop ?? 0;
    const viewRight = viewLeft + (viewport?.width ?? window.innerWidth);
    const viewBottom = viewTop + (viewport?.height ?? window.innerHeight);
    if (!width || bottom < viewTop || top > viewBottom || right < viewLeft || left > viewRight) {
      close();
      return;
    }

    const padding = 8;
    const gap = 4;
    const below = viewBottom - bottom - padding - gap;
    const above = top - viewTop - padding - gap;
    const menuWidth = Math.min(Math.max(440, width), viewRight - viewLeft - 2 * padding);
    menu.style.width = menuWidth + "px";
    menu.style.left = Math.min(Math.max(left, viewLeft + padding), viewRight - padding - menuWidth) + "px";
    // Let CSS cap the height on large screens, then use the side with more room on small screens.
    const placeAbove = below < Math.min(menu.scrollHeight + 2, 360) && above > below;
    menu.style.setProperty("--course-picker-space", Math.max(0, placeAbove ? above : below) + "px");
    menu.style.top = (placeAbove ? top - gap - menu.offsetHeight : bottom + gap) + "px";
  }

  function markActive(index) {
    if (active !== -1) visibleCourses[active]?.element.classList.remove("is-active");
    active = index;
    const element = visibleCourses[index]?.element;
    if (!element) {
      owner.removeAttribute("aria-activedescendant");
      return;
    }
    element.classList.add("is-active");
    owner.setAttribute("aria-activedescendant", element.id);
    const start = element.offsetTop;
    const end = start + element.offsetHeight;
    if (start < menu.scrollTop) menu.scrollTop = start;
    if (end > menu.scrollTop + menu.clientHeight) menu.scrollTop = end - menu.clientHeight;
  }

  function render(query = "") {
    const key = searchKey(query);
    visibleCourses = courses.filter(course => course.search.includes(key));
    const fragment = document.createDocumentFragment();
    let group;
    let section = fragment;
    active = -1;

    for (const [index, course] of visibleCourses.entries()) {
      if (course.group !== group) {
        group = course.group;
        section = fragment;
        if (group) {
          section = document.createElement("div");
          section.setAttribute("role", "group");
          section.setAttribute("aria-label", group);
          const heading = document.createElement("div");
          heading.className = "course-picker-group";
          heading.setAttribute("aria-hidden", "true");
          heading.textContent = group;
          section.append(heading);
          fragment.append(section);
        }
      }

      const row = document.createElement("div");
      row.id = "course-picker-option-" + index;
      row.className = "course-picker-option";
      row.dataset.option = index;
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", String(course.value === control.value));
      if (course.disabled) row.setAttribute("aria-disabled", "true");
      row.title = [course.name, course.detail].filter(Boolean).join(" · ");

      const name = document.createElement("span");
      name.className = "course-picker-name";
      name.textContent = course.name;
      row.append(name);
      if (course.detail) {
        const detail = document.createElement("span");
        detail.className = "course-picker-detail";
        detail.textContent = course.detail;
        row.append(detail);
      }
      course.element = row;
      section.append(row);
    }

    if (!visibleCourses.length) {
      const empty = document.createElement("div");
      empty.className = "course-picker-empty";
      empty.setAttribute("role", "status");
      empty.textContent = "일치하는 과목이 없어요.";
      fragment.append(empty);
    }

    menu.replaceChildren(fragment);
    menu.scrollTop = 0;
    menu.hidden = false;
    position();
    if (owner) markActive(owner.matches("button")
      ? visibleCourses.findIndex(course => course.value === control.value && !course.disabled) : -1);
  }

  function open(trigger) {
    if (owner === trigger) return;
    close();
    owner = trigger;
    control = owner.matches("input") ? owner : owner.nextElementSibling;
    const list = control === owner ? document.getElementById(owner.dataset.coursePicker) : control;
    courses = [...list.options].map(option => {
      const name = option.value ? (control === owner ? option.value : option.textContent) : "선택 안 함";
      const detail = control === owner ? option.getAttribute("label") ?? "" : "";
      return {
        name, detail, value: option.value, disabled: option.disabled,
        group: option.parentElement.matches("optgroup") ? option.parentElement.label : "",
        search: searchKey([name, detail, option.dataset.search ?? ""].join(" "))
      };
    });
    typed = false;
    typeahead = "";
    owner.setAttribute("aria-expanded", "true");
    menu.setAttribute("aria-label", owner.getAttribute("aria-label"));
    render();
  }

  function choose(index) {
    const course = visibleCourses[index];
    if (!course || course.disabled) return;
    const field = control;
    const changed = field.value !== course.value || typed;
    close();
    if (!changed) return;
    field.value = course.value;
    field.dispatchEvent(new Event("change", {bubbles: true}));
  }

  sheet.addEventListener("focusin", event => {
    if (event.target.matches("input" + selector)) open(event.target);
  });
  sheet.addEventListener("click", event => {
    const trigger = event.target.closest(selector);
    if (!trigger) return;
    if (owner === trigger && trigger.matches("button")) close();
    else open(trigger);
  });
  sheet.addEventListener("input", event => {
    if (!event.target.matches("input" + selector)) return;
    open(event.target);
    if (!owner) return;
    typed = true;
    render(event.target.value);
  });
  sheet.addEventListener("keydown", event => {
    const trigger = event.target.closest(selector);
    if (!trigger || event.isComposing) return;
    const {key} = event;
    if (key === "ArrowDown" || key === "ArrowUp") {
      event.preventDefault();
      open(trigger);
      if (!owner) return;
      const step = key === "ArrowDown" ? 1 : -1;
      const start = active === -1 && step === -1 ? visibleCourses.length : active;
      let next = start + step;
      while (visibleCourses[next]?.disabled) next += step;
      if (visibleCourses[next]) markActive(next);
    } else if (owner === trigger && key === "Escape") {
      event.preventDefault();
      close();
    } else if (owner === trigger && (key === "Enter" || (key === " " && control !== owner))) {
      event.preventDefault();
      if (active !== -1) choose(active);
      else if (control === owner) {
        close();
        trigger.blur();
      }
    } else if (trigger.matches("button") && key.length === 1 && key.trim() && !event.ctrlKey && !event.metaKey && !event.altKey) {
      open(trigger);
      if (!owner) return;
      const now = Date.now();
      typeahead = (now - lastKeyTime < 700 ? typeahead : "") + searchKey(key);
      lastKeyTime = now;
      const match = visibleCourses.findIndex(course => searchKey(course.name).startsWith(typeahead) && !course.disabled);
      if (match !== -1) markActive(match);
    }
  });

  menu.addEventListener("mousedown", event => {
    if (event.target.closest("[data-option]")) event.preventDefault();
  });
  menu.addEventListener("click", event => {
    const option = event.target.closest("[data-option]");
    if (option) choose(Number(option.dataset.option));
  });
  function closeOutside(event) {
    if (owner && !owner.contains(event.target) && !menu.contains(event.target)) close();
  }
  document.addEventListener("pointerdown", closeOutside);
  document.addEventListener("focusin", closeOutside);
  window.addEventListener("resize", position);
  window.addEventListener("scroll", event => {
    if (!menu.contains(event.target)) position();
  }, {capture: true, passive: true});
  viewport?.addEventListener("resize", position);
  viewport?.addEventListener("scroll", position);

  return close;
}