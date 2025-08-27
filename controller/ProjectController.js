const Task = require('../Model/Task');
const Project = require('../Model/Project');
const User = require('../Model/User');

const getAllProject = async (req, res) => {
    try {
        if (!req.user || !req.user._id) {
            return res.status(401).json({
                success: false,
                message: "User not authenticated"
            });
        }

        console.log('Fetching projects for user:', req.user._id);
        const projects = await Project.find({ userId: req.user._id })
            .populate('members', 'name email picture')
            .populate('tasks');

        console.log('Found projects:', projects);

        // Calculate progress for each project
        for (let project of projects) {
            await project.calculateProgress();
            await project.save();
        }

        // Log the final projects data
        console.log('Projects after progress calculation:', projects);

        res.status(200).json({
            success: true,
            projects
        });
    } catch (error) {
        console.error('Error in getAllProject:', error);
        res.status(500).json({
            success: false,
            message: "Error fetching projects",
            error: error.message
        });
    }
};


const createProject = async (req, res) => {
    try {
        console.log('Request body:', req.body);
        console.log('User from request:', req.user);

        if (!req.user || !req.user._id) {
            console.log('Authentication failed - no user or user._id');
            return res.status(401).json({
                success: false,
                message: "User not authenticated"
            });
        }

        const { 
            title, 
            description, 
            priority, 
            dueDate, 
            startDate,
            status,
            type,
            tags,
            createdBy,
            joincode,
            allowjoinByCode,
            members
        } = req.body;

        console.log('Extracted data:', {
            title,
            description,
            priority,
            dueDate,
            startDate,
            status,
            type,
            tags,
            createdBy,
            joincode,
            allowjoinByCode,
            members
        });

        // Validate required fields
        if (!title || !description) {
            console.log('Validation failed - missing required fields');
            return res.status(400).json({
                success: false,
                message: "Title and description are required"
            });
        }

        // Validate dates
        if (startDate && dueDate && new Date(startDate) > new Date(dueDate)) {
            console.log('Validation failed - invalid dates');
            return res.status(400).json({
                success: false,
                message: "Due date must be after start date"
            });
        }
        //generate code
        const generateCode = () => {
            const code = 'TF-' + Math.random().toString(36).substring(2, 8).toUpperCase();
            console.log('Generated join code:', code);
            return code;
        };

        // Create project data object
        const projectData = {
            title,
            description,
            priority: priority || 'medium',
            dueDate: dueDate || null,
            startDate: startDate || new Date(),
            status: status || 'planning',
            type: type || 'individual',
            userId: req.user._id,
            progress: 0,
            completedTasks: 0,
            totalTasks: 0,
            members: [req.user._id],
            tasks: [],
            tags: tags || [],
            createdBy: req.user._id,
            joincode: generateCode(),
            allowjoinByCode: type === 'group' // Enable join by code for group projects by default
        };

        console.log('Attempting to create project with data:', projectData);

        // Create new project
        const newProject = await Project.create(projectData);
        console.log('Project created successfully:', newProject);

        // Populate the created project
        const populatedProject = await Project.findById(newProject._id)
            .populate('members', 'name email picture')
            .populate('tasks');

        console.log('Populated project:', populatedProject);

        res.status(201).json({
            success: true,
            message: "Project created successfully",
            project: populatedProject
        });
    } catch (error) {
        console.error('Detailed error in createProject:', {
            message: error.message,
            stack: error.stack,
            name: error.name
        });
        res.status(500).json({
            success: false,
            message: "Error creating project",
            error: error.message
        });
    }
};

const getProject = async (req, res) => {
    try {
        const projectId = req.params.id;
        console.log('Getting project with ID:', projectId);
        
        if (!projectId) {
            return res.status(400).json({
                success: false,
                message: 'Project ID is required'
            });
        }

        console.log('Finding project and populating members...');
        const project = await Project.findById(projectId)
            .populate('members', 'name email picture')
            .populate('tasks');

        console.log('Found project:', project);
        console.log('Project members:', project?.members);

        if (!project) {
            return res.status(404).json({
                success: false,
                message: 'Project not found'
            });
        }

        // Calculate progress using the model's method
        await project.calculateProgress();
        await project.save();

        console.log('Sending response with project data');
        res.status(200).json({
            success: true,
            data: project
        });
    } catch (error) {
        console.error('Error in getProject:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching project',
            error: error.message
        });
    }
};

const joinByCode = async (req, res) => {
    try {
        const { code } = req.body;
        const userId = req.user._id;

        if (!code) {
            return res.status(400).json({
                success: false,
                message: 'Join code is required'
            });
        }

        const project = await Project.findOne({ joincode: code });

        if (!project) {
            return res.status(404).json({
                success: false,
                message: 'Invalid join code'
            });
        }

        if (!project.allowjoinByCode) {
            return res.status(403).json({
                success: false,
                message: 'This project is not accepting join requests'
            });
        }

        // Check if user is already a member
        if (project.members.includes(userId)) {
            return res.status(400).json({
                success: false,
                message: 'You are already a member of this project'
            });
        }

        // Add user to project members
        project.members.push(userId);
        await project.save();

        // Populate the updated project data
        const updatedProject = await Project.findById(project._id)
            .populate('members', 'name email picture')
            .populate('tasks');

        res.status(200).json({
            success: true,
            message: 'Successfully joined the project',
            project: updatedProject
        });
    } catch (error) {
        console.error('Error in joinByCode:', error);
        res.status(500).json({
            success: false,
            message: 'Error joining project',
            error: error.message
        });
    }
};

const toggleJoinByCode = async (req, res) => {
    try {
        const projectId = req.params.id;
        const { allowjoinByCode } = req.body;

        if (!projectId) {
            return res.status(400).json({
                success: false,
                message: 'Project ID is required'
            });
        }

        const project = await Project.findById(projectId);

        if (!project) {
            return res.status(404).json({
                success: false,
                message: 'Project not found'
            });
        }

        // Check if user is the project creator
        if (project.userId.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: 'Only project creator can modify join settings'
            });
        }

        project.allowjoinByCode = allowjoinByCode;
        await project.save();

        res.status(200).json({
            success: true,
            message: `Join by code ${allowjoinByCode ? 'enabled' : 'disabled'}`,
            project
        });
    } catch (error) {
        console.error('Error in toggleJoinByCode:', error);
        res.status(500).json({
            success: false,
            message: 'Error updating project settings',
            error: error.message
        });
    }
};

module.exports = {
    getAllProject,
    createProject,
    getProject,
    joinByCode,
    toggleJoinByCode
};


