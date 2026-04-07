import { State, Action, StateContext, Selector, createSelector, NgxsOnInit } from '@ngxs/store';
import { Task } from './task.model';
import {
  AddTask,
  ClearCompletedTasks,
  DeleteTask,
  LoadTasks,
  ToggleTask,
  UpdateTaskTitle,
} from './task.actions';
import { insertItem, patch, removeItem, updateItem } from '@ngxs/store/operators';

export interface TaskStateModel {
  tasks: Task[];
}

@State<TaskStateModel>({
  name: 'TaskManager',
  defaults: {
    tasks: [],
  },
})
export class TaskState implements NgxsOnInit {
  // ✅ Selector
  @Selector()
  static tasks(state: TaskStateModel) {
    return state.tasks;
  }

  // ✅ Selector to get task by ID
  static selectTaskById(id: number) {
    return createSelector([TaskState.tasks], (tasks: Task[]) =>
      tasks.find((task) => task.id === id),
    );
  }

  // ✅ Load Tasks
  @Action(LoadTasks)
  loadTasks(ctx: StateContext<TaskStateModel>) {
    const mockTasks: Task[] = [
      { id: 1, title: 'Learn NGXS basics', completed: false },
      { id: 2, title: 'Understand signals + NGXS', completed: false },
      { id: 3, title: 'Use new Angular control flow', completed: true },
    ];

    ctx.setState({
      tasks: mockTasks,
    });
  }

  ngxsOnInit(ctx: StateContext<TaskStateModel>) {
    ctx.dispatch(new LoadTasks());
  }

  // ✅ Add Task
  @Action(AddTask)
  addTask(ctx: StateContext<TaskStateModel>, action: AddTask) {
    const newTask: Task = {
      id: Date.now(),
      title: action.title,
      completed: false,
    };

    ctx.setState(
      patch({
        tasks: insertItem(newTask),
      }),
    );
  }

  // ✅ Toggle Task
  @Action(ToggleTask)
  toggleTask(ctx: StateContext<TaskStateModel>, action: ToggleTask) {
    ctx.setState(
      patch({
        tasks: updateItem<Task>(
          (task) => task.id === action.id,
          (task) => ({ ...task, completed: !task.completed }),
        ),
      }),
    );
  }

  // ✅ Update Task Title
  @Action(UpdateTaskTitle)
  updateTaskTitle(ctx: StateContext<TaskStateModel>, action: UpdateTaskTitle) {
    ctx.setState(
      patch({
        tasks: updateItem<Task>(
          (task) => task.id === action.id,
          (task) => ({ ...task, title: action.title }),
        ),
      }),
    );
  }

  // ✅ Clear Completed Tasks
  @Action(ClearCompletedTasks)
  clearCompletedTasks(ctx: StateContext<TaskStateModel>) {
    ctx.setState(
      patch({
        tasks: removeItem<Task>((task) => task.completed),
      }),
    );
  }

  @Action(DeleteTask)
  deleteTask(ctx: StateContext<TaskStateModel>, action: DeleteTask) {
    ctx.setState(
      patch({
        tasks: removeItem<Task>((task) => task.id === action.id),
      }),
    );
  }
}
