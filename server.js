require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { PrismaClient } = require('@prisma/client');

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// API Routes

// Get all hospitals
app.get('/api/hospitals', async (req, res) => {
  try {
    const hospitals = await prisma.hospital.findMany({
      include: { doctors: true }
    });
    res.json(hospitals);
  } catch (error) {
    console.error('Error fetching hospitals:', error);
    res.status(500).json({ error: 'Failed to fetch hospitals' });
  }
});

// Get all procedures
app.get('/api/procedures', async (req, res) => {
  try {
    const procedures = await prisma.procedure.findMany();
    res.json(procedures);
  } catch (error) {
    console.error('Error fetching procedures:', error);
    res.status(500).json({ error: 'Failed to fetch procedures' });
  }
});

// Get doctors by hospital and/or procedure
app.get('/api/doctors', async (req, res) => {
  const { hospitalId, procedureId } = req.query;
  
  try {
    const where = {};
    if (hospitalId) where.hospitalId = parseInt(hospitalId);
    if (procedureId) {
      where.procedures = {
        some: { procedureId: parseInt(procedureId) }
      };
    }

    const doctors = await prisma.doctor.findMany({
      where,
      include: {
        hospital: true,
        procedures: { include: { procedure: true } }
      }
    });
    res.json(doctors);
  } catch (error) {
    console.error('Error fetching doctors:', error);
    res.status(500).json({ error: 'Failed to fetch doctors' });
  }
});

// Get available time slots for a doctor on a specific date
app.get('/api/available-slots', async (req, res) => {
  const { doctorId, date } = req.query;
  
  try {
    const appointments = await prisma.appointment.findMany({
      where: {
        doctorId: parseInt(doctorId),
        date: {
          gte: new Date(date),
          lt: new Date(new Date(date).setDate(new Date(date).getDate() + 1))
        },
        status: 'scheduled'
      },
      select: { date: true }
    });

    // Generate all possible slots (9:00 - 18:00, 30 min intervals)
    const bookedTimes = appointments.map(a => new Date(a.date).getHours() * 60 + new Date(a.date).getMinutes());
    const allSlots = [];
    
    for (let hour = 9; hour < 18; hour++) {
      for (let min = 0; min < 60; min += 30) {
        const time = hour * 60 + min;
        if (!bookedTimes.includes(time)) {
          allSlots.push(`${hour.toString().padStart(2, '0')}:${min.toString().padStart(2, '0')}`);
        }
      }
    }

    res.json(allSlots);
  } catch (error) {
    console.error('Error fetching available slots:', error);
    res.status(500).json({ error: 'Failed to fetch available slots' });
  }
});

// Create appointment
app.post('/api/appointments', async (req, res) => {
  const { patientName, patientPhone, procedureId, doctorId, hospitalId, date } = req.body;
  
  try {
    // Check if time slot is available
    const existingAppointment = await prisma.appointment.findFirst({
      where: {
        doctorId: parseInt(doctorId),
        date: new Date(date),
        status: 'scheduled'
      }
    });

    if (existingAppointment) {
      return res.status(400).json({ error: 'Time slot is already booked' });
    }

    const appointment = await prisma.appointment.create({
      data: {
        patientName,
        patientPhone,
        procedureId: parseInt(procedureId),
        doctorId: parseInt(doctorId),
        hospitalId: parseInt(hospitalId),
        date: new Date(date)
      },
      include: {
        procedure: true,
        doctor: { include: { hospital: true } }
      }
    });

    res.status(201).json(appointment);
  } catch (error) {
    console.error('Error creating appointment:', error);
    res.status(500).json({ error: 'Failed to create appointment' });
  }
});

// Get all appointments
app.get('/api/appointments', async (req, res) => {
  try {
    const appointments = await prisma.appointment.findMany({
      include: {
        procedure: true,
        doctor: { include: { hospital: true } }
      },
      orderBy: { date: 'desc' }
    });
    res.json(appointments);
  } catch (error) {
    console.error('Error fetching appointments:', error);
    res.status(500).json({ error: 'Failed to fetch appointments' });
  }
});

// Delete appointment
app.delete('/api/appointments/:id', async (req, res) => {
  try {
    await prisma.appointment.delete({
      where: { id: parseInt(req.params.id) }
    });
    res.json({ message: 'Appointment deleted successfully' });
  } catch (error) {
    console.error('Error deleting appointment:', error);
    res.status(500).json({ error: 'Failed to delete appointment' });
  }
});

// Seed initial data
app.post('/api/seed', async (req, res) => {
  try {
    // Create hospitals
    const hospital1 = await prisma.hospital.upsert({
      where: { id: 1 },
      update: {},
      create: {
        name: 'Городская клиническая больница №1',
        address: 'ул. Ленина, 123',
        phone: '+7 (495) 123-45-67'
      }
    });

    const hospital2 = await prisma.hospital.upsert({
      where: { id: 2 },
      update: {},
      create: {
        name: 'Медицинский центр "Здоровье"',
        address: 'ул. Мира, 45',
        phone: '+7 (495) 765-43-21'
      }
    });

    // Create procedures
    const proc1 = await prisma.procedure.upsert({
      where: { id: 1 },
      update: {},
      create: {
        name: 'Терапевтический приём',
        description: 'Первичный осмотр терапевта',
        duration: 30,
        price: 1500
      }
    });

    const proc2 = await prisma.procedure.upsert({
      where: { id: 2 },
      update: {},
      create: {
        name: 'Кардиологический осмотр',
        description: 'Консультация кардиолога с ЭКГ',
        duration: 45,
        price: 2500
      }
    });

    const proc3 = await prisma.procedure.upsert({
      where: { id: 3 },
      update: {},
      create: {
        name: 'МРТ головного мозга',
        description: 'Магнитно-резонансная томография',
        duration: 60,
        price: 8000
      }
    });

    const proc4 = await prisma.procedure.upsert({
      where: { id: 4 },
      update: {},
      create: {
        name: 'УЗИ органов брюшной полости',
        description: 'Ультразвуковое исследование',
        duration: 30,
        price: 2000
      }
    });

    // Create doctors
    const doc1 = await prisma.doctor.upsert({
      where: { id: 1 },
      update: {},
      create: {
        name: 'Иванов Иван Иванович',
        specialization: 'Терапевт',
        hospitalId: 1
      }
    });

    const doc2 = await prisma.doctor.upsert({
      where: { id: 2 },
      update: {},
      create: {
        name: 'Петрова Мария Сергеевна',
        specialization: 'Кардиолог',
        hospitalId: 1
      }
    });

    const doc3 = await prisma.doctor.upsert({
      where: { id: 3 },
      update: {},
      create: {
        name: 'Сидоров Алексей Петрович',
        specialization: 'Терапевт',
        hospitalId: 2
      }
    });

    const doc4 = await prisma.doctor.upsert({
      where: { id: 4 },
      update: {},
      create: {
        name: 'Козлова Елена Викторовна',
        specialization: 'Рентгенолог',
        hospitalId: 2
      }
    });

    // Link doctors to procedures
    await prisma.doctorProcedure.upsert({
      where: { doctorId_procedureId: { doctorId: 1, procedureId: 1 } },
      update: {},
      create: { doctorId: 1, procedureId: 1 }
    });

    await prisma.doctorProcedure.upsert({
      where: { doctorId_procedureId: { doctorId: 2, procedureId: 2 } },
      update: {},
      create: { doctorId: 2, procedureId: 2 }
    });

    await prisma.doctorProcedure.upsert({
      where: { doctorId_procedureId: { doctorId: 3, procedureId: 1 } },
      update: {},
      create: { doctorId: 3, procedureId: 1 }
    });

    await prisma.doctorProcedure.upsert({
      where: { doctorId_procedureId: { doctorId: 3, procedureId: 3 } },
      update: {},
      create: { doctorId: 3, procedureId: 3 }
    });

    await prisma.doctorProcedure.upsert({
      where: { doctorId_procedureId: { doctorId: 4, procedureId: 4 } },
      update: {},
      create: { doctorId: 4, procedureId: 4 }
    });

    res.json({ message: 'Database seeded successfully' });
  } catch (error) {
    console.error('Error seeding database:', error);
    res.status(500).json({ error: 'Failed to seed database' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});