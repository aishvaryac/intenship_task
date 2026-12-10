const API_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:4000/api";

export const getTasks = async () => {
    const response = await fetch(`${API_URL}/tasks`, { credentials: "include" });

    if (!response.ok) {
        throw new Error("Failed to fetch tasks");
    }

    const result = await response.json();
    return result.data;
};


export const createTask = async (task) => {
    const formData = new FormData();

    Object.entries(task).forEach(([key, value]) => {
        if (key === "attachment") {
            if (value) formData.append("attachment", value);
        } else if (key === "tags") {
            formData.append(key, JSON.stringify(value));
        } else if (value !== undefined && value !== null) {
            formData.append(key, value);
        }
    });

    const response = await fetch(`${API_URL}/tasks`, {
        method: "POST",
        credentials: "include",
        body: formData
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message || "Failed to create task");
    }

    return result.data;
};


export const deleteTask = async (id) => {
    const response = await fetch(`${API_URL}/tasks/${id}`, {
        method: "DELETE",
        credentials: "include"
    });

    if (!response.ok) {
        throw new Error("Failed to delete task");
    }

    return response.json();
};