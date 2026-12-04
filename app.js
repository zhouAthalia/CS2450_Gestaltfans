//keys used to identify each type of data in browser's localStorage
const TASKS_KEY = "gestaltfans.tasks";
const CATEGORIES_KEY = "gestaltfans.taskCategories";
const NOTES_KEY = "gestaltfans.notes";
const FOOD_METER_KEY = "gestaltfans.foodMeter";

//limit note's detail shown on Notes page (detail is shown when note is clicked on)
const NOTE_PREVIEW_LIMIT = 120;

//read saved tasks from localStorage, uses empty array when no tasks saved
function loadTasks() {
    return JSON.parse(localStorage.getItem(TASKS_KEY) || "[]");
}

//converts tasks array to JSON and save to localStorage
function saveTasks(tasks) {
    localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
}

//read saved task categories from localStorage
function loadCategories() {
    return JSON.parse(localStorage.getItem(CATEGORIES_KEY) || "[]");
}

//save current task categories in localStorage
function saveCategories(categories) {
    localStorage.setItem(CATEGORIES_KEY, JSON.stringify(categories));
}

//return id from an edit URL, or null when form is creating a new item
function getEditId() {
    return new URLSearchParams(window.location.search).get("id");
}

//confirmation query parameters are one time messages so remove them beforere-rendering page after an item is removed
function clearTaskPageConfirmationParams() {
    const url = new URL(window.location.href);
    ["added", "updated", "categoryAdded", "categoryUpdated"].forEach((parameter) => {
        url.searchParams.delete(parameter);
    });
    window.history.replaceState({}, "", url);
}

//read saved notes from localStorage
function loadNotes() {
  return JSON.parse(localStorage.getItem(NOTES_KEY) || "[]");
}

//save current notes array in localStorage
function saveNotes(notes) {
  localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
}

//read current food meter value, keeping it between 0 and 10 (may need to be adjusted)
function loadFoodMeter() {
    const savedValue = Number(localStorage.getItem(FOOD_METER_KEY));
    return Number.isFinite(savedValue)
        ? Math.min(10, Math.max(0, savedValue))
        : 0;
}

//save the food meter value for use on every page.
function saveFoodMeter(value) {
    localStorage.setItem(FOOD_METER_KEY, String(Math.min(10, Math.max(0, value))));
}

//feed pet by spending one point from food meter
function feedPet() {
    saveFoodMeter(loadFoodMeter() - 1);
    updateFoodMeterDisplays();
}

//update every visible food meter in shared profile header
function updateFoodMeterDisplays() {
    document.querySelectorAll(".xp").forEach((meter) => {
        meter.textContent = `${loadFoodMeter()}/10`;
    });
}

//move completed task progress into food meter and start next day
function rollProgress(button) {
    const tasks = loadTasks();
    const earnedFood = tasks
        .filter((task) => task.completed)
        .reduce((total, task) => total + (Number(task.difficulty) || 0), 0);

    const currentFood = loadFoodMeter();
    const newFood = Math.min(10, currentFood + earnedFood);
    saveFoodMeter(newFood);

    //remove completed tasks after their progress has been awarded
    saveTasks(tasks.filter((task) => !task.completed));
    updateFoodMeterDisplays();

    const originalText = button.textContent;
    button.textContent = earnedFood > 0
        ? `+${earnedFood} Food`
        : "No Food Added";
    button.disabled = true;

    window.setTimeout(() => {
        button.textContent = originalText;
        button.disabled = false;
    }, 1800);
}

//add progress control to shared header on every page
function initializeProgressControls() {
    updateFoodMeterDisplays();

    document.querySelectorAll(".profile").forEach((profile) => {
        if (profile.querySelector(".next-day-btn")) return;

        const feedButton = profile.querySelector(".feed-btn");
        if (feedButton && !feedButton.dataset.feedInitialized) {
            feedButton.addEventListener("click", feedPet);
            feedButton.dataset.feedInitialized = "true";
        }

        const button = document.createElement("button");
        button.type = "button";
        button.className = "next-day-btn";
        button.textContent = "Go to Next Day";
        button.setAttribute(
            "aria-label",
            "Go to the next day and add completed task progress to the food meter"
        );
        button.addEventListener("click", () => rollProgress(button));

        if (feedButton) {
            feedButton.insertAdjacentElement("afterend", button);
        } else {
            profile.appendChild(button);
        }
    });
}

//populate a category dropdown with categories saved by user
function populateCategoryOptions(listSelector, dataAttribute, selectedCategories = []) {
    const categoryList = document.querySelector(listSelector);
    if (!categoryList) return;

    const savedCategories = loadCategories();
    const categoryNames = [...new Set([
        ...savedCategories.map((category) => category.name),
        ...selectedCategories,
        ...(savedCategories.length === 0 && selectedCategories.length === 0
            ? ["Category 1", "Category 2", "Category 3"]
            : [])
    ])];

    categoryList.replaceChildren();

    categoryNames.forEach((categoryName) => {
        const item = document.createElement("li");
        const label = document.createElement("label");
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.dataset[dataAttribute] = categoryName;
        checkbox.checked = selectedCategories.includes(categoryName);

        label.append(checkbox, document.createTextNode(` ${categoryName}`));
        item.appendChild(label);
        categoryList.appendChild(item);
    });

    if (categoryNames.length === 0) {
        const empty = document.createElement("li");
        empty.textContent = "No categories available yet.";
        categoryList.appendChild(empty);
    }
}

//set up form used for creating new note and editing existing note
function initializeAddNotePage() {
    //find controls that are only present on add-note.html
    const finishButton = document.querySelector("#finish-note");
    const titleInput = document.querySelector("#note-name");
    const detailsInput = document.querySelector("#note-details");
    if (!finishButton || !titleInput || !detailsInput) return;

    //id in the URL is for user clicking existing note to view/edit, no id = new note
    const noteId = new URLSearchParams(window.location.search).get("id");
    const notes = loadNotes();
    const noteToEdit = noteId ? notes.find((note) => String(note.id) === noteId) : null;
    let difficulty = noteToEdit?.difficulty || 0;
    const stars = [...document.querySelectorAll(".dstar")];
    const selectedCategories = Array.isArray(noteToEdit?.categories)
        ? noteToEdit.categories
        : [];

    //use saved categories when creating or editing a note
    populateCategoryOptions(".dropdown--lg ul", "noteCategory", selectedCategories);

    if (noteToEdit) {
        //fill form with selected note's existing values
        document.title = "Edit Note";
        document.querySelector("#note-form-heading").textContent = "Edit Note";
        finishButton.textContent = "Save Changes";
        titleInput.value = noteToEdit.title || "";
        detailsInput.value = noteToEdit.details || "";
        document.querySelectorAll("[data-note-category]").forEach((checkbox) => {
            checkbox.checked = selectedCategories.includes(checkbox.dataset.noteCategory);
        });
    }

    stars.forEach((star, index) => {
        //clicking star sets the difficulty to star's position
        star.addEventListener("click", () => {

            difficulty = index + 1;
            stars.forEach((item, itemIndex) => item.classList.toggle("on", itemIndex < difficulty));
        });

        star.classList.toggle("on", index < difficulty);
    });

    finishButton.addEventListener("click", () => {

        //title requirement for note (no title = do not save)
        const title = titleInput.value.trim();
        if (!title) {

            titleInput.reportValidity();
            return;
        }

        //collects names of all selected categories
        const categories = [...document.querySelectorAll("[data-note-category]")].filter((checkbox) => checkbox.checked)
        .map((checkbox) => checkbox.dataset.noteCategory);

        //create object to be stored for this note, reuse existing id when editing note
        const note = {
            id: noteToEdit ? noteToEdit.id : Date.now(),
            title,
            details: detailsInput.value.trim(),
            difficulty,
            categories
        };

        //replace matching note when editing, otherwise append new note
        const updatedNotes = noteToEdit
        ? notes.map((savedNote) => savedNote.id === noteToEdit.id ? note : savedNote)
        : [...notes, note];

        saveNotes(updatedNotes);
        //return to Notes page after saving
        window.location.href = "notes_page.html?saved=1";
    });
}

//render all saved notes on the Notes page
function initializeNotesPage() {
    const noteList = document.querySelector("#note-list");
    const categoryList = document.querySelector("#note-category-list");
    if (!noteList && !categoryList) return;

    if (categoryList) {
        categoryList.replaceChildren();
        const categories = loadCategories();

        if (categories.length === 0) {
            const empty = document.createElement("p");
            empty.className = "category-empty";
            empty.append("No categories have been added yet. ");
            const link = document.createElement("a");
            link.href = "add-category-note.html";
            link.textContent = "Add your first category!";
            empty.appendChild(link);
            categoryList.appendChild(empty);
        }

        categories.forEach((category) => {
            const card = document.createElement("div");
            card.className = "saved-category-card";

            const name = document.createElement("span");
            name.className = "saved-category-name";
            name.textContent = category.name;

            const actions = document.createElement("div");
            actions.className = "saved-item-actions";

            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.className = "item-action item-action--edit";
            editButton.textContent = "Edit";
            editButton.addEventListener("click", () => {
                window.location.href = `add-category-note.html?id=${encodeURIComponent(category.id)}`;
            });

            const removeButton = document.createElement("button");
            removeButton.type = "button";
            removeButton.className = "item-action item-action--remove";
            removeButton.textContent = "Remove";
            removeButton.addEventListener("click", () => {
                if (!window.confirm(`Remove the category “${category.name}”?`)) return;

                saveCategories(loadCategories().filter(
                    (savedCategory) => savedCategory.id !== category.id
                ));
                saveTasks(loadTasks().map((task) => ({
                    ...task,
                    categories: Array.isArray(task.categories)
                        ? task.categories.filter((name) => name !== category.name)
                        : []
                })));
                saveNotes(loadNotes().map((note) => ({
                    ...note,
                    categories: Array.isArray(note.categories)
                        ? note.categories.filter((name) => name !== category.name)
                        : []
                })));
                initializeNotesPage();
            });

            actions.append(editButton, removeButton);
            card.append(name, actions);
            categoryList.appendChild(card);
        });
    }

    if (!noteList) return;
    noteList.replaceChildren();

    if (new URLSearchParams(window.location.search).has("saved")) {
        const confirmation = document.createElement("div");
        confirmation.className = "note-confirmation";
        confirmation.textContent = "Note saved successfully!";
        noteList.appendChild(confirmation);
    }

    const notes = loadNotes();
    if (notes.length === 0) {
        const empty = document.createElement("p");
        empty.className = "note-empty";
        empty.append("No notes have been added yet. ");
        const link = document.createElement("a");
        link.href = "add-note.html";
        link.textContent = "Add your first note!";
        empty.appendChild(link);
        noteList.appendChild(empty);
    }

    notes.forEach((note) => {
        const card = document.createElement("article");
        card.className = "saved-note-card";

        const title = document.createElement("span");
        title.className = "saved-note-title";
        title.textContent = note.title;
        card.appendChild(title);

        const difficulty = document.createElement("div");
        const difficultyValue = Number(note.difficulty) || 0;
        difficulty.className = "saved-note-difficulty";
        difficulty.setAttribute("aria-label", `Difficulty: ${difficultyValue} out of 5`);

        for (let index = 0; index < 5; index++) {
            const star = document.createElement("span");
            star.textContent = "★";
            star.className = index < difficultyValue ? "filled" : "";
            difficulty.appendChild(star);
        }
        card.appendChild(difficulty);
        

        if (note.details) {
            const details = document.createElement("span");
            details.className = "saved-note-details";
            details.textContent = note.details.length > NOTE_PREVIEW_LIMIT
                ? `${note.details.slice(0, NOTE_PREVIEW_LIMIT).trimEnd()}…`
                : note.details;
            card.appendChild(details);
        }

        if (Array.isArray(note.categories) && note.categories.length > 0) {
            const category = document.createElement("span");
            category.className = "saved-note-category";
            category.textContent = `Category: ${note.categories.join(", ")}`;
            card.appendChild(category);
        }

        const actions = document.createElement("div");
        actions.className = "saved-item-actions saved-note-actions";

        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.className = "item-action item-action--edit";
        editButton.textContent = "Edit";
        editButton.addEventListener("click", () => {
            window.location.href = `add-note.html?id=${encodeURIComponent(note.id)}`;
        });

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "item-action item-action--remove";
        removeButton.textContent = "Remove";
        removeButton.addEventListener("click", () => {
            if (!window.confirm(`Remove the note “${note.title}”?`)) return;
            saveNotes(loadNotes().filter((savedNote) => savedNote.id !== note.id));
            initializeNotesPage();
        });

        actions.append(editButton, removeButton);
        card.appendChild(actions);
        noteList.appendChild(card);
    });
}

function initializeAddTaskPage() {
    //elements exist only on add-task.html
    const finishButton = document.querySelector("#finish-task");
    const nameInput = document.querySelector("#task-name");
    if (!finishButton || !nameInput) return;

    const taskId = getEditId();
    const tasks = loadTasks();
    const taskToEdit = taskId ? tasks.find((task) => String(task.id) === taskId) : null;

    //keep track of difficulty stars the user selected
    let difficulty = taskToEdit?.difficulty || 0;

    if (taskToEdit) {
        document.title = "Edit Task";
        nameInput.value = taskToEdit.title || "";
        document.querySelector("#task-details").value = taskToEdit.details || "";
        document.querySelector("#task-date").value = taskToEdit.dueDate || "";
        finishButton.textContent = "Save Task Changes";
    }

    //build category options from saved categories so edits use current data
    const categoryList = document.querySelector(".dropdown--lg ul");
    const savedCategories = loadCategories();
    const existingTaskCategories = Array.isArray(taskToEdit?.categories) ? taskToEdit.categories : [];
    const categoryNames = [...new Set([
        ...savedCategories.map((category) => category.name),
        ...existingTaskCategories,
        ...(savedCategories.length === 0 && existingTaskCategories.length === 0
            ? ["Category 1", "Category 2", "Category 3"]
            : [])
    ])];
    if (categoryList) {
        categoryList.replaceChildren();

        categoryNames.forEach((categoryName) => {
            const item = document.createElement("li");
            const label = document.createElement("label");
            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.dataset.taskCategory = categoryName;
            checkbox.checked = existingTaskCategories.includes(categoryName);
            label.append(checkbox, document.createTextNode(` ${categoryName}`));
            item.appendChild(label);
            categoryList.appendChild(item);
        });

        if (categoryNames.length === 0) {
            const empty = document.createElement("li");
            empty.textContent = "No categories available yet.";
            categoryList.appendChild(empty);
        }
    }

    //find the five difficulty stars on the task form
    const stars = document.querySelectorAll(".dstar");

    stars.forEach((star, index) => {
        star.addEventListener("click", () => {
            difficulty = index + 1;
            stars.forEach((item) => {
                const itemIndex = [...stars].indexOf(item);
            item.classList.toggle("on", itemIndex < difficulty);
            });
        });

        star.classList.toggle("on", index < difficulty);
    });

    finishButton.addEventListener("click", () => {
        const title = nameInput.value.trim();
        if (!title) {
            nameInput.reportValidity();
            return;
        }

        //collect every checked task category
        const categories = [...document.querySelectorAll("[data-task-category]")].filter((checkbox) => checkbox.checked)
        .map((checkbox) => checkbox.dataset.taskCategory);

        //reuse existing id and completion state during an edit
        const task = {
            id: taskToEdit ? taskToEdit.id : Date.now(),
            title,
            details: document.querySelector("#task-details").value.trim(),
            difficulty,
            dueDate: document.querySelector("#task-date").value,
            categories,
            completed: taskToEdit ? Boolean(taskToEdit.completed) : false
        };

        const updatedTasks = taskToEdit
            ? tasks.map((savedTask) => savedTask.id === taskToEdit.id ? task : savedTask)
            : [...tasks, task];

        saveTasks(updatedTasks);
        //return to actual tasks page after saving task
        window.location.href = `tasks_page.html?${taskToEdit ? "updated=1" : "added=1"}`;
    });
}

function initializeTaskPage() {
    //task list only present on tasks_page.html (for now*)
    const taskList = document.querySelector("#task-list");
    if (!taskList) return;

    const tasks = loadTasks();
    const categories = loadCategories();
     taskList.replaceChildren();

    const categoryList = document.querySelector("#category-list");
    if (categoryList) {
        categoryList.replaceChildren();

        if (new URLSearchParams(window.location.search).has("categoryAdded")) {
            const confirmation = document.createElement("div");
            confirmation.className = "category-confirmation";
            confirmation.textContent = "Category added successfully!";

            const closeButton = document.createElement("button");
            closeButton.className = "category-confirmation-close";
            closeButton.type = "button";
            closeButton.setAttribute("aria-label", "Close confirmation");
            closeButton.textContent = "×";
            closeButton.addEventListener("click", () => confirmation.remove());

            confirmation.appendChild(closeButton);
            categoryList.appendChild(confirmation);
        }

        if (new URLSearchParams(window.location.search).has("categoryUpdated")) {
            const confirmation = document.createElement("div");
            confirmation.className = "category-confirmation";
            confirmation.textContent = "Category updated successfully!";

            const closeButton = document.createElement("button");
            closeButton.className = "category-confirmation-close";
            closeButton.type = "button";
            closeButton.setAttribute("aria-label", "Close confirmation");
            closeButton.textContent = "×";
            closeButton.addEventListener("click", () => confirmation.remove());

            confirmation.appendChild(closeButton);
            categoryList.appendChild(confirmation);
        }

        if (categories.length === 0) {
            const emptyCategories = document.createElement("p");
            emptyCategories.className = "category-empty";
            emptyCategories.append("No categories have been added yet. ");
            const link = document.createElement("a");
            link.href = "add-category-task.html";
            link.textContent = "Add your first category!";
            emptyCategories.appendChild(link);
            categoryList.appendChild(emptyCategories);
        }

        else {
            categories.forEach((category) => {
            const categoryCard = document.createElement("div");
            categoryCard.className = "saved-category-card";

            const categoryName = document.createElement("span");
            categoryName.className = "saved-category-name";
            categoryName.textContent = category.name;

            const categoryActions = document.createElement("div");
            categoryActions.className = "saved-item-actions";

            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.className = "item-action item-action--edit";
            editButton.textContent = "Edit";
            editButton.addEventListener("click", () => {
                window.location.href = `add-category-task.html?id=${encodeURIComponent(category.id)}`;
            });

            const removeButton = document.createElement("button");
            removeButton.type = "button";
            removeButton.className = "item-action item-action--remove";
            removeButton.textContent = "Remove";
            removeButton.addEventListener("click", () => {
                if (!window.confirm(`Remove the category “${category.name}”?`)) return;

                const remainingCategories = loadCategories().filter(
                    (savedCategory) => savedCategory.id !== category.id
                );
                saveCategories(remainingCategories);

                //detach removed category from every task that used it
                const updatedTasks = loadTasks().map((task) => ({
                    ...task,
                    categories: Array.isArray(task.categories)
                        ? task.categories.filter((name) => name !== category.name)
                        : []
                }));
                saveTasks(updatedTasks);
                const updatedNotes = loadNotes().map((note) => ({
                    ...note,
                    categories: Array.isArray(note.categories)
                        ? note.categories.filter((name) => name !== category.name)
                        : []
                }));
                saveNotes(updatedNotes);
                clearTaskPageConfirmationParams();
                initializeTaskPage();
            });

            categoryActions.append(editButton, removeButton);
            categoryCard.append(categoryName, categoryActions);
            categoryList.appendChild(categoryCard);
            });
        }
    }

    if (new URLSearchParams(window.location.search).has("added")) {
        const confirmation = document.createElement("div");
        confirmation.className = "task-confirmation";
        const confirmationText = document.createElement("span");
        confirmationText.textContent = "Task added successfully!";

        const closeButton = document.createElement("button");
        closeButton.className = "task-confirmation-close";
        closeButton.type = "button";
        closeButton.setAttribute("aria-label", "Close confirmation");
        closeButton.textContent = "×";
        closeButton.addEventListener("click", () => confirmation.remove());

        confirmation.append(confirmationText, closeButton);
        taskList.appendChild(confirmation);
    }

    if (new URLSearchParams(window.location.search).has("updated")) {
        const confirmation = document.createElement("div");
        confirmation.className = "task-confirmation";
        const confirmationText = document.createElement("span");
        confirmationText.textContent = "Task updated successfully!";

        const closeButton = document.createElement("button");
        closeButton.className = "task-confirmation-close";
        closeButton.type = "button";
        closeButton.setAttribute("aria-label", "Close confirmation");
        closeButton.textContent = "×";
        closeButton.addEventListener("click", () => confirmation.remove());

        confirmation.append(confirmationText, closeButton);
        taskList.appendChild(confirmation);
    }

    if (tasks.length === 0) {
        const empty = document.createElement("p");
        empty.className = "task-empty";
        empty.append("No tasks have been added yet. ");
        const link = document.createElement("a");
        link.href = "add-task.html";
        link.textContent = "Add your first task!";
        empty.appendChild(link);
        taskList.appendChild(empty);
        return;
    }

    //builds task card for each saved task
    tasks.forEach((task) => {
        const categories = Array.isArray(task.categories) ? task.categories : [];
        const card = document.createElement("article");
        card.className = "saved-task-card";

        const row = document.createElement("label");
        row.className = "saved-task-row";
    
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.className = "task-check";
        checkbox.checked = task.completed;

        const title = document.createElement("span");
        title.className = "saved-task-title";
        title.textContent = task.title;
        title.classList.toggle("completed-task", task.completed);

        const difficulty = document.createElement("div");
        difficulty.className = "saved-task-difficulty";
        difficulty.setAttribute("aria-label", `Difficulty: ${task.difficulty || 0} out of 5`);

        for (let index = 0; index < 5; index++) {
            const star = document.createElement("span");
            star.textContent = "★";
            star.className = index < (task.difficulty || 0) ? "filled" : "";
            difficulty.appendChild(star);
        }

        checkbox.addEventListener("change", () => {
            //save new completion state when checkbox changes
            task.completed = checkbox.checked;
            title.classList.toggle("completed-task", task.completed);
            saveTasks(tasks);
        });

        row.append(checkbox, title);
        card.appendChild(row);
        card.appendChild(difficulty);

        const taskActions = document.createElement("div");
        taskActions.className = "saved-item-actions saved-task-actions";

        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.className = "item-action item-action--edit";
        editButton.textContent = "Edit";
        editButton.addEventListener("click", () => {
            window.location.href = `add-task.html?id=${encodeURIComponent(task.id)}`;
        });

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "item-action item-action--remove";
        removeButton.textContent = "Remove";
        removeButton.addEventListener("click", () => {
            if (!window.confirm(`Remove the task “${task.title}”?`)) return;
            saveTasks(loadTasks().filter((savedTask) => savedTask.id !== task.id));
            clearTaskPageConfirmationParams();
            initializeTaskPage();
        });

        taskActions.append(editButton, removeButton);
        card.appendChild(taskActions);

        if (task.details) {
            const details = document.createElement("p");
            details.className = "saved-task-details";
            details.textContent = task.details;
            card.appendChild(details);
        }

        if (task.dueDate) {
            const date = document.createElement("p");
            date.className = "saved-task-date";
            const [year, month, day] = task.dueDate.split("-");
            const formattedDate = new Date(Number(year), Number(month) - 1, Number(day))
                .toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "long",
                    day: "numeric"
                });

            date.textContent = `Due: ${formattedDate}`;
            card.appendChild(date);
        }

        if (categories.length > 0) {
            const category = document.createElement("p");
            category.className = "saved-task-category";
            category.textContent = `Category: ${categories.join(", ")}`;
            card.appendChild(category);
        }

        taskList.appendChild(card);
    });
}

function initializeAddCategoryPage() {
    //elements exist only on add-category-task.html
    const finishButton = document.querySelector("#finish-category");
    const nameInput = document.querySelector("#category-name");
    if (!finishButton || !nameInput) return;

    const categoryId = getEditId();
    const categories = loadCategories();
    const categoryToEdit = categoryId
        ? categories.find((category) => String(category.id) === categoryId)
        : null;

    if (categoryToEdit) {
        document.title = "Edit Category";
        document.querySelector("h2").textContent = "Edit Category";
        nameInput.value = categoryToEdit.name || "";
        document.querySelector("#category-details").value = categoryToEdit.details || "";
        finishButton.textContent = "Save Category Changes";
    }

    finishButton.addEventListener("click", () => {
        const name = nameInput.value.trim();
        if (!name) {
            nameInput.reportValidity();
            return;
        }

        const category = {
            //reuse existing id during an edit
            id: categoryToEdit ? categoryToEdit.id : Date.now(),
            name,
            details: document.querySelector("#category-details").value.trim()
        };

        const updatedCategories = categoryToEdit
            ? categories.map((savedCategory) => savedCategory.id === categoryToEdit.id ? category : savedCategory)
            : [...categories, category];

        saveCategories(updatedCategories);

        //if category was renamed, update task references to new name
        if (categoryToEdit && categoryToEdit.name !== category.name) {
            const updatedTasks = loadTasks().map((task) => ({
                ...task,
                categories: Array.isArray(task.categories)
                    ? task.categories.map((taskCategory) =>
                        taskCategory === categoryToEdit.name ? category.name : taskCategory
                    )
                    : []
            }));
            saveTasks(updatedTasks);

            const updatedNotes = loadNotes().map((note) => ({
                ...note,
                categories: Array.isArray(note.categories)
                    ? note.categories.map((noteCategory) =>
                        noteCategory === categoryToEdit.name ? category.name : noteCategory
                    )
                    : []
            }));
            saveNotes(updatedNotes);
        }

        const isNotesPage = window.location.pathname.endsWith("add-category-note.html");
        const destination = isNotesPage ? "notes_page.html" : "tasks_page.html";
        window.location.href = `${destination}?${categoryToEdit ? "categoryUpdated=1" : "categoryAdded=1"}`;
    });
}

//format a yyyy-mm-dd string as MM/DD/YYYY for the home screen
function formatShortDate(isoDate) {
    const [year, month, day] = isoDate.split("-");
    return `${month}/${day}/${year}`;
}

//render saved tasks on the home screen as grouped bubbles
function renderHomeTasks() {
    const homeList = document.querySelector("#home-task-list");
    if (!homeList) return;

    homeList.replaceChildren();
    const tasks = loadTasks();

    if (tasks.length === 0) {
        const group = document.createElement("div");
        group.className = "task-group";

        const empty = document.createElement("p");
        empty.className = "home-task-empty";
        empty.append("No tasks have been added yet. ");
        const link = document.createElement("a");
        link.href = "add-task.html";
        link.textContent = "Add your first task!";
        empty.appendChild(link);

        group.appendChild(empty);
        homeList.appendChild(group);
        return;
    }

    //build one checkbox row for a task; changes are saved straight to localStorage
    function buildTaskRow(task) {
        const row = document.createElement("label");
        row.className = "row";

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.className = "task-check";
        checkbox.checked = Boolean(task.completed);

        const label = document.createElement("span");
        label.className = "row-label";
        label.textContent = task.title;
        label.classList.toggle("completed-task", Boolean(task.completed));

        const stars = document.createElement("span");
        stars.className = "home-task-stars";
        stars.setAttribute("aria-label", `Difficulty: ${task.difficulty || 0} out of 5`);
        for (let index = 0; index < 5; index++) {
            const star = document.createElement("span");
            star.textContent = "★";
            star.className = index < (Number(task.difficulty) || 0) ? "filled" : "";
            stars.appendChild(star);
        }

        checkbox.addEventListener("change", () => {
            //reload so a change made in another tab is not overwritten
            const allTasks = loadTasks();
            const saved = allTasks.find((item) => item.id === task.id);
            if (saved) saved.completed = checkbox.checked;
            saveTasks(allTasks);
            label.classList.toggle("completed-task", checkbox.checked);
        });

        row.append(checkbox, label, stars);
        return row;
    }

    //add a titled bubble of tasks (skips empty groups)
    function addGroup(heading, groupTasks, showDates) {
        if (groupTasks.length === 0) return;

        const group = document.createElement("div");
        group.className = "task-group";

        const headingEl = document.createElement("p");
        headingEl.className = "text";
        headingEl.textContent = heading;
        group.appendChild(headingEl);

        let lastDate = null;
        groupTasks.forEach((task) => {
            //print each due date once above the tasks that share it
            if (showDates && task.dueDate !== lastDate) {
                const dateEl = document.createElement("p");
                dateEl.className = "text";
                dateEl.textContent = formatShortDate(task.dueDate);
                group.appendChild(dateEl);
                lastDate = task.dueDate;
            }
            group.appendChild(buildTaskRow(task));
        });

        homeList.appendChild(group);
    }

    const byDate = (a, b) => a.dueDate.localeCompare(b.dueDate);
    const open = tasks.filter((task) => !task.completed);
    const done = tasks.filter((task) => task.completed);

    //tasks with a due date go first, soonest on top
    addGroup("Due soon:", open.filter((task) => task.dueDate).sort(byDate), true);
    addGroup("No due date:", open.filter((task) => !task.dueDate), false);
    addGroup("Completed:", done, false);
}

function initializeHomePage() {
    renderHomeTasks();

    const homeNotes = document.querySelector("#home-note-list");
    if (!homeNotes) return;

    homeNotes.replaceChildren();
    const notes = loadNotes();

    if (notes.length === 0) {
        const empty = document.createElement("p");
        empty.className = "home-note-empty";
        empty.append("No notes have been added yet. ");
        const link = document.createElement("a");
        link.href = "add-note.html";
        link.textContent = "Add your first note!";
        empty.appendChild(link);
        homeNotes.appendChild(empty);
        return;
    }

    //newest notes first
    [...notes].reverse().forEach((note) => {
        const cell = document.createElement("div");
        cell.className = "cell";
        const categories = Array.isArray(note.categories) && note.categories.length > 0
            ? ` (${note.categories.join(", ")})`
            : "";
        cell.textContent = `${note.title}${categories}`;
        cell.style.cursor = "pointer";
        //clicking a note opens it in the edit form
        cell.addEventListener("click", () => {
            window.location.href = `add-note.html?id=${encodeURIComponent(note.id)}`;
        });
        homeNotes.appendChild(cell);
    });
}

function initializeApp() {
    initializeProgressControls();
    initializeAddNotePage();
    initializeAddTaskPage();
    initializeAddCategoryPage();
    initializeTaskPage();
    initializeNotesPage();
    initializeHomePage();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeApp);
}

else {
    initializeApp();
}
