import { useState } from "react";
import DashboardLayout from "./components/DashboardLayout.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import TasksPage from "./pages/TasksPage.jsx";
import AnalyticsPage from "./pages/AnalyticsPage.jsx";
import SettingsPage from "./pages/SettingsPage.jsx";
import { useTasks } from "./hooks/useTasks.js";
import { useSettings } from "./hooks/useSettings.js";
import { useRoute } from "./hooks/useRoute.js";

export default function App() {
  const { tasks, addTask, addTasks, removeTask, removeImported, resetTasks, updateStatus } = useTasks();
  const { settings, saveSettings, resetSettings } = useSettings();
  const { route, navigate } = useRoute();
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");

  const handleCreate = (data) => {
    addTask(data);
    setShowForm(false);
  };

  const openNewTask = () => {
    setShowForm(true);
    navigate("tasks");
  };

  const handleSearch = (value) => {
    setSearch(value);
    if (value && route !== "tasks") navigate("tasks");
  };

  let page;
  switch (route) {
    case "tasks":
      page = (
        <TasksPage
          tasks={tasks}
          search={search}
          onSearch={setSearch}
          showForm={showForm}
          onShowForm={setShowForm}
          onCreate={handleCreate}
          onStatusChange={updateStatus}
          onDelete={removeTask}
          onImport={addTasks}
          settings={settings}
        />
      );
      break;
    case "analytics":
      page = <AnalyticsPage tasks={tasks} />;
      break;
    case "settings":
      page = (
        <SettingsPage
          key={JSON.stringify(settings)}
          settings={settings}
          onSave={saveSettings}
          onResetSettings={resetSettings}
          onRemoveImported={removeImported}
          onResetTasks={resetTasks}
        />
      );
      break;
    default:
      page = (
        <DashboardPage
          tasks={tasks}
          onStatusChange={updateStatus}
          onDelete={removeTask}
          navigate={navigate}
          displayName={settings.displayName}
        />
      );
  }

  return (
    <DashboardLayout
      active={route}
      onSelect={navigate}
      onNewTask={openNewTask}
      search={search}
      onSearch={handleSearch}
      displayName={settings.displayName}
      compact={settings.compactCards}
    >
      {page}
    </DashboardLayout>
  );
}
