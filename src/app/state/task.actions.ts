export class LoadTasks {
  static readonly type = '[Task] Load Tasks';
}

export class AddTask {
  static readonly type = '[Task] Add Task';
  constructor(public title: string) {}
}

export class ToggleTask {
  static readonly type = '[Task] Toggle Task';
  constructor(public id: number) {}
}

export class DeleteTask {
  static readonly type = '[Task] Delete Task';
  constructor(public id: number) {}
}

export class ClearCompletedTasks {
  static readonly type = '[Task] Clear Completed Tasks';
}
export class UpdateTaskTitle {
  static readonly type = '[Task] Update Task Title';
  constructor(
    public id: number,
    public title: string,
  ) {}
}
