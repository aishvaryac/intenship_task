
const API_URL = import.meta.env.VITE_API_BASE_URL;

export const summarizeTask = async (task) => {
    const response = await fetch(`${API_URL}/ai/summarize`, {
        method: "POST",
        credentials: "include",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            title: task.title,
            description: task.description || "",
            assignee: task.assignee || "",
            priority: task.priority,
            status: task.status,
            dueDate: task.dueDate || "",
            tags: task.tags || []
        })
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(
            result.message || "Unable to summarize task"
        );
    }

    return result.data.summary;
};
