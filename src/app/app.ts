import { Component, computed, Signal, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Store } from '@ngxs/store';
import { TaskState } from './state/task.state';
import { Task } from './state/task.model';
import { AddTask, ToggleTask } from './state/task.actions';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpEventType } from '@angular/common/http';
import { Observable } from 'rxjs/internal/Observable';
import { map } from 'rxjs/internal/operators/map';
import { from } from 'rxjs/internal/observable/from';
import {
  catchError,
  filter,
  finalize,
  last,
  mergeMap,
  retry,
  scan,
  switchMap,
  takeUntil,
  tap,
} from 'rxjs/operators';
import { Subject, throwError } from 'rxjs';

type Filter = 'all' | 'completed' | 'pending';
export interface FileChunk {
  index: number;
  start: number;
  end: number;
  progress: number;
  status: 'pending' | 'uploading' | 'done' | 'error';
}

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, FormsModule, CommonModule],
  standalone: true,
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly title = signal('task-manager');
  public tasks: Signal<Task[]>;
  public newTaskTitle = signal('');
  public fileUploadProgress = signal(0);
  selectedFile!: File;
  private readonly API_URL = 'http://localhost:5000/api/upload';
  private readonly CHUNK_SIZE = 5 * 1024 * 1024; // 5MB
  filter = signal<Filter>('all');
  private cancel$ = new Subject<void>();

  filteredTasks = computed(() => {
    const tasks = this.tasks();
    const filter = this.filter();

    switch (filter) {
      case 'completed':
        return tasks.filter((t) => t.completed);
      case 'pending':
        return tasks.filter((t) => !t.completed);
      default:
        return tasks;
    }
  });

  totalCount = computed(() => this.tasks().length);
  completedCount = computed(() => this.tasks().filter((t) => t.completed).length);
  pendingCount = computed(() => this.tasks().filter((t) => !t.completed).length);

  constructor(
    private store: Store,
    private http: HttpClient,
  ) {
    this.tasks = this.store.selectSignal(TaskState.tasks);
  }

  ngOnInit() {
    // this.store.dispatch(new LoadTasks());
  }

  addTask() {
    if (!this.newTaskTitle().trim()) return;

    this.store.dispatch(new AddTask(this.newTaskTitle()));
    this.newTaskTitle.set('');
  }

  toggleTask(id: number) {
    this.store.dispatch(new ToggleTask(id));
  }

  setFilter(filter: Filter) {
    this.filter.set(filter);
  }

  generateFileId(file: File): string {
    return `${file.name}-${file.size}-${file.lastModified}`;
  }

  onFileSelected(event: any) {
    this.selectedFile = event.target.files[0];
  }

  uploadFile() {
    const sizeInMB = this.selectedFile.size / (1024 * 1024);

    if (sizeInMB < 10) {
      this.uploadSmallFile();
    } else {
      this.uploadLargeFile();
    }
  }

  uploadSmallFile() {
    // TODO: Implement simple upload for small files (<10MB)
    this.uploadFileInChunksAdvanced(this.selectedFile).subscribe((progress) =>
      this.fileUploadProgress.set(progress),
    );
  }

  uploadLargeFile() {
    this.uploadFileInChunksAdvanced(this.selectedFile).subscribe((progress) =>
      this.fileUploadProgress.set(progress),
    );
  }

  createChunks(file: File, chunkSize: number): FileChunk[] {
    const chunks: FileChunk[] = [];
    let index = 0;

    for (let start = 0; start < file.size; start += chunkSize) {
      const end = Math.min(start + chunkSize, file.size);

      chunks.push({
        index,
        start,
        end,
        progress: 0,
        status: 'pending',
      });

      index++;
    }

    return chunks;
  }

  uploadFileInChunksAdvanced(file: File): Observable<number> {
    const CONCURRENCY = 4;

    const fileId = this.generateFileId(file);
    const chunks = this.createChunks(file, this.CHUNK_SIZE);

    const totalSize = file.size;

    return from(chunks).pipe(
      takeUntil(this.cancel$),

      mergeMap((chunk) => this.uploadSingleChunk(file, chunk, fileId), CONCURRENCY),

      map(() => {
        // 🔥 Calculate total uploaded bytes
        const uploadedBytes = chunks.reduce((sum, c) => sum + c.progress, 0);

        return Math.round((uploadedBytes / totalSize) * 100);
      }),
    );
  }

  uploadSingleChunk(file: File, chunk: FileChunk, fileId: string): Observable<number> {
    const blob = file.slice(chunk.start, chunk.end);

    const formData = new FormData();
    formData.append('file', blob);
    formData.append('fileId', fileId);
    formData.append('chunkIndex', chunk.index.toString());

    chunk.status = 'uploading';

    return this.http
      .post(`${this.API_URL}/chunk`, formData, {
        reportProgress: true,
        observe: 'events',
      })
      .pipe(
        tap((event: any) => {
          if (event.type === HttpEventType.UploadProgress) {
            chunk.progress = event.loaded; // store BYTES uploaded
          }

          if (event.type === HttpEventType.Response) {
            chunk.progress = chunk.end - chunk.start; // full chunk uploaded
            chunk.status = 'done';
          }
        }),
        filter(
          (event) =>
            event.type === HttpEventType.UploadProgress || event.type === HttpEventType.Response,
        ),
        map(() => chunk.progress), // emit bytes uploaded for this chunk
        retry(3),
        catchError((err) => {
          chunk.status = 'error';
          return throwError(() => err);
        }),
      );
  }

  getUploadedChunks(fileId: string): Observable<number[]> {
    return this.http.get<number[]>(`${this.API_URL}/uploaded-chunks/${fileId}`);
  }

  mergeFile(fileId: string, fileName: string, totalChunks: number) {
    return this.http.post(`${this.API_URL}/merge`, {
      fileId,
      fileName,
      totalChunks,
    });
  }

  uploadWithResume(file: File): Observable<number> {
    const CHUNK_SIZE = 5 * 1024 * 1024;
    const fileId = this.generateFileId(file);

    const chunks = this.createChunks(file, CHUNK_SIZE);

    return this.getUploadedChunks(fileId).pipe(
      switchMap((uploadedIndexes) => {
        const remainingChunks = chunks.filter((c) => !uploadedIndexes.includes(c.index));

        return from(remainingChunks).pipe(
          mergeMap((chunk) => this.uploadSingleChunk(file, chunk, fileId), 4),

          map(() => {
            const uploadedBytes = chunks.reduce((sum, c) => sum + c.progress, 0);
            return Math.round((uploadedBytes / file.size) * 100);
          }),
        );
      }),
    );
  }

  cancelUpload() {
    this.cancel$.next();
  }

  startAdvancedUpload() {
    const file = this.selectedFile;

    const fileId = this.generateFileId(file);
    const totalChunks = Math.ceil(file.size / this.CHUNK_SIZE);

    this.uploadFileInChunksAdvanced(file)
      .pipe(
        tap((progress) => this.fileUploadProgress.set(progress)),
        last(), // wait for completion
        switchMap(() => this.mergeFile(fileId, file.name, totalChunks)),
      )
      .subscribe({
        next: () => console.log('✅ Upload + merge complete'),
        error: (err) => console.error(err),
      });
  }

  startResumeUpload() {
    this.uploadWithResume(this.selectedFile).subscribe((progress) =>
      this.fileUploadProgress.set(progress),
    );
  }
}
