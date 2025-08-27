const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema({
    title: {
        type: String,
        required: [true, 'Project title is required'],
        trim: true,
        minlength: [3, 'Project title must be at least 3 characters long']
    },
    description: {
        type: String,
        required: [true, 'Project description is required'],
        trim: true
    },
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'User ID is required']
    },
    type: {
        type: String,
        enum: ['individual', 'group'],
        default: 'individual'
    },
    status: {
        type: String,
        enum: ['planning', 'inProgress', 'completed', 'onHold'],
        default: 'planning'
    },
    priority: {
        type: String,
        enum: ['low', 'medium', 'high'],
        default: 'medium'
    },
    startDate: {
        type: Date,
        required: [true, 'Start date is required']
    },
    dueDate: {
        type: Date,
        required: false
    },
    progress: {
        type: Number,
        min: 0,
        max: 100,
        default: 0
    },
    completedTasks: {
        type: Number,
        default: 0
    },
    totalTasks: {
        type: Number,
        default: 0
    },
    members: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }],
    tasks: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Task'
    }],
    tags: [{
        type: String,
        trim: true
    }],
    completedAt: {
        type: Date
    },
    joincode: { 
        type: String,
        unique: true,
        required: true,
        default: function() {
            return 'TF-' + Math.random().toString(36).substring(2, 8).toUpperCase();
        }
    },
    allowjoinByCode: { 
        type: Boolean, 
        default: function() {
            return this.type === 'group';
        }
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
});

// Add a method to calculate progress
projectSchema.methods.calculateProgress = async function() {
    try {
        const Task = mongoose.model('Task');
        const tasks = await Task.find({ projectID: this._id });
        
        if (!tasks || !Array.isArray(tasks)) {
            console.error('No tasks found or invalid tasks data');
            this.totalTasks = 0;
            this.completedTasks = 0;
            this.progress = 0;
            return 0;
        }

        const completedTasks = tasks.filter(task => task && task.status === 'completed').length;
        const totalTasks = tasks.length;
        
        this.totalTasks = totalTasks;
        this.completedTasks = completedTasks;
        this.progress = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);
        
        return this.progress;
    } catch (error) {
        console.error('Error calculating progress:', error);
        this.totalTasks = 0;
        this.completedTasks = 0;
        this.progress = 0;
        return 0;
    }
};

// Add a pre-save middleware to update progress
projectSchema.pre('save', async function(next) {
    try {
        if (this.isModified('tasks') || this.isNew) {
            await this.calculateProgress();
        }
        next();
    } catch (error) {
        console.error('Error in pre-save middleware:', error);
        next(error);
    }
});

const Project = mongoose.model('Project', projectSchema);

module.exports = Project;
